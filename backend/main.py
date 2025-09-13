from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import json
import random
import string
from typing import Dict, List
import asyncio

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Room:
    def __init__(self, code: str, creator_id: str, creator_name: str):
        self.code = code
        self.creator_id = creator_id
        self.participants: Dict[str, WebSocket] = {}
        self.user_names: Dict[str, str] = {creator_id: creator_name}
        self.screen_sharer: str = None


rooms: Dict[str, Room] = {}


class CreateRoomRequest(BaseModel):
    user_name: str


class JoinRoomRequest(BaseModel):
    room_code: str
    user_name: str


def generate_room_code() -> str:
    return ''.join(random.choices(string.digits, k=6))


@app.post("/api/create-room")
async def create_room(request: CreateRoomRequest):
    room_code = generate_room_code()
    while room_code in rooms:
        room_code = generate_room_code()

    user_id = f"user_{len(rooms)}_{random.randint(1000, 9999)}"
    rooms[room_code] = Room(room_code, user_id, request.user_name)

    return {
        "room_code": room_code,
        "user_id": user_id,
        "user_name": request.user_name,
        "is_creator": True
    }


@app.post("/api/join-room")
async def join_room(request: JoinRoomRequest):
    if request.room_code not in rooms:
        raise HTTPException(status_code=404, detail="Sala no encontrada")

    room = rooms[request.room_code]
    if len(room.participants) >= 4:
        raise HTTPException(status_code=400, detail="Sala llena")

    user_id = f"user_{request.room_code}_{random.randint(1000, 9999)}"
    room.user_names[user_id] = request.user_name

    return {
        "room_code": request.room_code,
        "user_id": user_id,
        "user_name": request.user_name,
        "is_creator": False
    }


@app.websocket("/ws/{room_code}/{user_id}")
async def websocket_endpoint(websocket: WebSocket, room_code: str, user_id: str):
    if room_code not in rooms:
        await websocket.close(code=1008)
        return

    room = rooms[room_code]
    await websocket.accept()
    room.participants[user_id] = websocket

    await broadcast_to_room(room_code, {
        "type": "user_joined",
        "user_id": user_id,
        "participants_count": len(room.participants)
    }, exclude_user=user_id)

    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)

            if message["type"] == "start_screen_share":
                room.screen_sharer = user_id
                await broadcast_to_room(room_code, {
                    "type": "screen_share_started",
                    "sharer_id": user_id
                }, exclude_user=user_id)

            elif message["type"] == "stop_screen_share":
                if user_id == room.screen_sharer:
                    room.screen_sharer = None
                    await broadcast_to_room(room_code, {
                        "type": "screen_share_stopped"
                    }, exclude_user=user_id)

            elif message["type"] == "webrtc_signal":
                await broadcast_to_room(room_code, {
                    "type": "webrtc_signal",
                    "signal": message["signal"],
                    "from_user": user_id
                }, exclude_user=user_id)

            elif message["type"] == "chat_message":
                user_name = room.user_names.get(user_id, f"Usuario {user_id[-4:]}")
                await broadcast_to_room(room_code, {
                    "type": "chat_message",
                    "message": message["message"],
                    "from_user": user_id,
                    "user_name": user_name,
                    "timestamp": message.get("timestamp")
                }, exclude_user=user_id)

    except WebSocketDisconnect:
        pass
    finally:
        if user_id in room.participants:
            del room.participants[user_id]

        if user_id == room.screen_sharer:
            room.screen_sharer = None
            await broadcast_to_room(room_code, {
                "type": "screen_share_stopped"
            })

        await broadcast_to_room(room_code, {
            "type": "user_left",
            "user_id": user_id,
            "participants_count": len(room.participants)
        })

        if len(room.participants) == 0:
            del rooms[room_code]


async def broadcast_to_room(room_code: str, message: dict, exclude_user: str = None):
    if room_code not in rooms:
        return

    room = rooms[room_code]
    disconnected = []

    for user_id, websocket in room.participants.items():
        if user_id != exclude_user:
            try:
                await websocket.send_text(json.dumps(message))
            except:
                disconnected.append(user_id)

    for user_id in disconnected:
        if user_id in room.participants:
            del room.participants[user_id]


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "active_rooms": len(rooms)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
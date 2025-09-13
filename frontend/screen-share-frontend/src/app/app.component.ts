import {Component, ElementRef, OnDestroy, OnInit, ViewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {CommonModule} from '@angular/common';

interface RoomData {
  room_code: string;
  user_id: string;
  user_name: string;
  is_creator: boolean;
}

@Component({
  selector: 'app-root',
  imports: [
    CommonModule,
    FormsModule,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit, OnDestroy {
  @ViewChild('localVideo') localVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('remoteVideo') remoteVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('chatMessagesPortal') chatMessagesElement!: ElementRef;

  roomData: RoomData | null = null;
  userName = '';
  roomCodeInput = '';
  error = '';
  loading = false;
  loadingMessage = '';

  websocket: WebSocket | null = null;
  localStream: MediaStream | null = null;
  peerConnection: RTCPeerConnection | null = null;

  isScreenSharing = false;
  remoteScreenSharing = false;
  participantCount = 1;
  isMuted = false;

  chatMessages: any[] = [];
  chatMessage = '';

  private readonly API_BASE = 'http://localhost:8000';
  private readonly WS_BASE = 'ws://localhost:8000';

  ngOnInit() {
    this.setupWebRTC();
  }

  ngOnDestroy() {
    this.cleanup();
  }

  async createRoom() {
    if (!this.userName.trim()) return;

    this.loading = true;
    this.loadingMessage = 'Creando sala...';

    try {
      const response = await fetch(`${this.API_BASE}/api/create-room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_name: this.userName })
      });

      if (!response.ok) throw new Error('Error creando sala');

      this.roomData = await response.json();
      this.connectWebSocket();
      this.error = '';
    } catch (err) {
      this.error = 'Error creando la sala. Verifica que el servidor esté funcionando.';
    } finally {
      this.loading = false;
    }
  }

  async joinRoom() {
    if (!this.userName.trim() || !this.roomCodeInput.trim()) return;

    this.loading = true;
    this.loadingMessage = 'Uniéndose a la sala...';

    try {
      const response = await fetch(`${this.API_BASE}/api/join-room`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_code: this.roomCodeInput,
          user_name: this.userName
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail);
      }

      this.roomData = await response.json();
      this.connectWebSocket();
      this.error = '';
    } catch (err: any) {
      this.error = err.message || 'Error uniéndose a la sala';
    } finally {
      this.loading = false;
    }
  }

  connectWebSocket() {
    if (!this.roomData) return;

    const wsUrl = `${this.WS_BASE}/ws/${this.roomData.room_code}/${this.roomData.user_id}`;
    this.websocket = new WebSocket(wsUrl);

    this.websocket.onopen = () => {
      console.log('WebSocket conectado');
    };

    this.websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleWebSocketMessage(message);
    };

    this.websocket.onclose = () => {
      this.error = 'Conexión perdida con el servidor';
    };

    this.websocket.onerror = () => {
      this.error = 'Error de conexión WebSocket';
    };
  }

  async handleWebSocketMessage(message: any) {
    console.log('Mensaje WebSocket recibido:', message.type);

    switch (message.type) {
      case 'user_joined':
      case 'user_left':
        this.participantCount = message.participants_count;
        console.log('Participantes actualizados:', this.participantCount);
        break;

      case 'screen_share_started':
        console.log('Alguien empezó a compartir pantalla');
        this.remoteScreenSharing = true;
        break;

      case 'screen_share_stopped':
        console.log('Pantalla compartida detenida');
        this.remoteScreenSharing = false;
        if (this.remoteVideo) {
          this.remoteVideo.nativeElement.srcObject = null;
        }
        break;

      case 'webrtc_signal':
        console.log('Señal WebRTC recibida:', message.signal.type);
        await this.handleWebRTCSignal(message.signal);
        break;

      case 'chat_message':
        this.chatMessages.push({
          ...message,
          fromSelf: false,
          display_name: message.user_name || `Usuario ${message.from_user?.slice(-4) || ''}`
        });
        this.scrollChatToBottom();
        break;
    }
  }

  async startScreenShare() {
    try {
      this.loading = true;
      this.loadingMessage = 'Iniciando compartir pantalla...';
      console.log('Iniciando captura de pantalla...');

      // Simplificar las opciones para mayor compatibilidad
      this.localStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true
      });

      console.log('Stream obtenido:', {
        video: this.localStream.getVideoTracks().length,
        audio: this.localStream.getAudioTracks().length
      });

      // Mostrar video local
      if (this.localVideo) {
        this.localVideo.nativeElement.srcObject = this.localStream;
        console.log('Video local asignado');
      }

      // CREAR NUEVA CONEXIÓN WebRTC para cada share
      this.setupWebRTC();

      // Esperar un poco para que se establezca la conexión
      await new Promise(resolve => setTimeout(resolve, 100));

      if (this.peerConnection) {
        // Agregar tracks al peer connection
        this.localStream.getTracks().forEach(track => {
          console.log('Agregando track:', track.kind, track.enabled);
          this.peerConnection!.addTrack(track, this.localStream!);
        });

        // Crear oferta con configuración específica
        const offer = await this.peerConnection.createOffer({
          offerToReceiveVideo: false,
          offerToReceiveAudio: false
        });

        await this.peerConnection.setLocalDescription(offer);
        console.log('Oferta creada y descripción local establecida');

        this.sendWebSocketMessage({
          type: 'webrtc_signal',
          signal: { type: 'offer', sdp: offer }
        });
      }

      // Detectar cuando termine la captura
      this.localStream.getVideoTracks()[0].onended = () => {
        console.log('Captura de pantalla terminada por el usuario');
        this.stopScreenShare();
      };

      this.isScreenSharing = true;
      this.sendWebSocketMessage({ type: 'start_screen_share' });
      console.log('Compartir pantalla iniciado exitosamente');

    } catch (err: any) {
      console.error('Error completo:', err);
      if (err.name === 'NotAllowedError') {
        this.error = 'Permisos denegados para compartir pantalla';
      } else if (err.name === 'NotFoundError') {
        this.error = 'No se encontró pantalla para compartir';
      } else {
        this.error = `Error: ${err.message}`;
      }
    } finally {
      this.loading = false;
    }
  }

  stopScreenShare() {
    console.log('Deteniendo compartir pantalla...');

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        track.stop();
        console.log('Track detenido:', track.kind);
      });
      this.localStream = null;
    }

    if (this.localVideo) {
      this.localVideo.nativeElement.srcObject = null;
    }

    this.isScreenSharing = false;
    this.sendWebSocketMessage({ type: 'stop_screen_share' });
  }

  setupWebRTC() {
    console.log('Configurando WebRTC...');

    // Cerrar conexión anterior si existe
    if (this.peerConnection) {
      this.peerConnection.close();
    }

    this.peerConnection = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });

    this.peerConnection.ontrack = (event) => {
      console.log('¡Track recibido!', {
        streams: event.streams.length,
        track: event.track.kind,
        enabled: event.track.enabled,
        readyState: event.track.readyState
      });

      if (event.streams[0] && this.remoteVideo) {
        this.remoteVideo.nativeElement.srcObject = event.streams[0];
        console.log('Stream asignado al elemento de video remoto');

        // Verificar que el video se reproduce
        setTimeout(() => {
          const video = this.remoteVideo.nativeElement;
          console.log('Estado del video remoto:', {
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            readyState: video.readyState,
            networkState: video.networkState
          });
        }, 1000);
      }
    };

    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('ICE candidate generado');
        this.sendWebSocketMessage({
          type: 'webrtc_signal',
          signal: { type: 'ice-candidate', candidate: event.candidate }
        });
      }
    };

    this.peerConnection.onconnectionstatechange = () => {
      console.log('Estado de conexión WebRTC:', this.peerConnection?.connectionState);
      if (this.peerConnection?.connectionState === 'failed') {
        console.error('Conexión WebRTC falló');
        this.error = 'Conexión WebRTC falló. Reintentando...';
        setTimeout(() => this.setupWebRTC(), 2000);
      }
    };

    this.peerConnection.oniceconnectionstatechange = () => {
      console.log('Estado ICE:', this.peerConnection?.iceConnectionState);
    };

    console.log('WebRTC configurado correctamente');
  }

  async handleWebRTCSignal(signal: any) {
    if (!this.peerConnection) {
      console.error('No hay peer connection');
      return;
    }

    try {
      if (signal.type === 'offer') {
        console.log('Procesando oferta...');
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(signal.sdp));

        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);

        console.log('Respuesta creada y enviada');
        this.sendWebSocketMessage({
          type: 'webrtc_signal',
          signal: { type: 'answer', sdp: answer }
        });

      } else if (signal.type === 'answer') {
        console.log('Procesando respuesta...');
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(signal.sdp));

      } else if (signal.type === 'ice-candidate') {
        console.log('Agregando ICE candidate...');
        await this.peerConnection.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch (error) {
      console.error('Error procesando señal WebRTC:', error);
    }
  }

  sendChatMessage() {
    if (!this.chatMessage.trim()) return;

    const message = {
      type: 'chat_message',
      message: this.chatMessage.trim(),
      timestamp: new Date().toISOString()
    };

    this.chatMessages.push({
      ...message,
      fromSelf: true,
      display_name: this.roomData?.user_name || 'Tú'
    });

    this.sendWebSocketMessage(message);
    this.chatMessage = '';
    this.scrollChatToBottom();
  }

  sendWebSocketMessage(message: any) {
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      this.websocket.send(JSON.stringify(message));
    } else {
      console.error('WebSocket no está conectado');
    }
  }

  leaveRoom() {
    this.cleanup();
    this.roomData = null;
    this.error = '';
    this.chatMessages = [];
    this.participantCount = 1;
    this.isScreenSharing = false;
    this.remoteScreenSharing = false;
  }

  cleanup() {
    console.log('Limpiando recursos...');

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }
    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
  }

  scrollChatToBottom() {
    setTimeout(() => {
      if (this.chatMessagesElement) {
        const element = this.chatMessagesElement.nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    }, 100);
  }

  formatTime(timestamp: string): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  restartWebRTC() {
    console.log('Reiniciando conexión WebRTC...');
    this.setupWebRTC();
  }

  adjustVolume(event: any) {
    if (this.remoteVideo) {
      this.remoteVideo.nativeElement.volume = parseFloat(event.target.value);
      console.log('Volumen ajustado a:', event.target.value);
    }
  }

  toggleMute() {
    if (this.remoteVideo) {
      this.isMuted = !this.isMuted;
      this.remoteVideo.nativeElement.muted = this.isMuted;
      console.log('Audio', this.isMuted ? 'silenciado' : 'activado');
    }
  }
}

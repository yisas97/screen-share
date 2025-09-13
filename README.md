# 🖥️ Screen Share App

Una aplicación web para compartir pantalla en tiempo real con chat integrado, desarrollada con **FastAPI** (backend) y **Angular** (frontend).

## 📋 Descripción

Screen Share App permite a los usuarios crear salas virtuales donde pueden compartir sus pantallas con otros participantes. La aplicación incluye funcionalidades de chat en tiempo real y soporte para hasta 4 participantes por sala.

## ✨ Características

- 🏠 **Creación de salas**: Genera códigos únicos de 6 dígitos
- 🚪 **Unión a salas**: Únete usando códigos de sala
- 🖥️ **Compartir pantalla**: WebRTC para transmisión de pantalla en tiempo real
- 💬 **Chat en tiempo real**: Comunicación instantánea entre participantes
- 👥 **Multi-usuario**: Soporte para hasta 4 participantes por sala
- 🔊 **Control de audio**: Silenciar/ajustar volumen
- 📱 **Responsive**: Interfaz adaptable a diferentes dispositivos

## 🛠️ Tecnologías

### Backend
- **FastAPI** - Framework web de alto rendimiento
- **WebSockets** - Comunicación en tiempo real
- **Uvicorn** - Servidor ASGI
- **Pydantic** - Validación de datos
- **Python 3.x**

### Frontend
- **Angular 19** - Framework frontend
- **TypeScript** - Lenguaje tipado
- **WebRTC API** - Para compartir pantalla
- **WebSocket API** - Comunicación tiempo real
- **HTML5/CSS3** - Interfaz de usuario

## 📁 Estructura del Proyecto

```
screen-share-app/
├── backend/                    # Servidor FastAPI
│   ├── main.py                # Archivo principal del servidor
│   ├── requirements.txt       # Dependencias de Python
│   ├── venv/                  # Entorno virtual (no incluido en Git)
│   └── .gitignore            # Archivos a ignorar
├── frontend/                  # Aplicación Angular
│   ├── screen-share-frontend/ # Proyecto Angular principal
│   │   ├── src/              # Código fuente
│   │   │   ├── app/         # Componentes de la aplicación
│   │   │   └── ...          # Otros archivos de configuración
│   │   ├── package.json     # Dependencias de Node.js
│   │   └── angular.json     # Configuración de Angular
│   └── package.json         # Configuración global del frontend
└── README.md                # Este archivo
```

## 🚀 Instalación y Configuración

### Prerrequisitos
- Python 3.8+
- Node.js 18+
- npm o yarn

### Backend (FastAPI)

1. **Navegar al directorio del backend**:
   ```bash
   cd backend
   ```

2. **Crear y activar entorno virtual**:
   ```bash
   # Windows
   python -m venv venv
   venv\Scripts\activate
   
   # Linux/macOS
   python -m venv venv
   source venv/bin/activate
   ```

3. **Instalar dependencias**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Ejecutar el servidor**:
   ```bash
   python main.py
   ```
   
   El servidor estará disponible en: `http://localhost:8000`

### Frontend (Angular)

1. **Navegar al directorio del frontend**:
   ```bash
   cd frontend/screen-share-frontend
   ```

2. **Instalar dependencias**:
   ```bash
   npm install
   ```

3. **Ejecutar la aplicación**:
   ```bash
   npm start
   # o
   ng serve
   ```
   
   La aplicación estará disponible en: `http://localhost:4200`

## 💻 Uso

1. **Iniciar el backend**: Ejecuta el servidor FastAPI en `http://localhost:8000`
2. **Iniciar el frontend**: Ejecuta la aplicación Angular en `http://localhost:4200`
3. **Crear una sala**: Ingresa tu nombre y haz clic en "Crear Sala"
4. **Unirse a una sala**: Ingresa el código de sala de 6 dígitos y tu nombre
5. **Compartir pantalla**: Haz clic en "Compartir Pantalla" y selecciona qué compartir
6. **Chatear**: Usa el panel de chat para comunicarte con otros participantes

## 🔧 API Endpoints

### REST API
- `POST /api/create-room` - Crear una nueva sala
- `POST /api/join-room` - Unirse a una sala existente
- `GET /api/health` - Estado del servidor

### WebSocket
- `WS /ws/{room_code}/{user_id}` - Conexión WebSocket para tiempo real

## 🌐 Funcionalidades WebRTC

La aplicación utiliza WebRTC para:
- Captura de pantalla (`getDisplayMedia`)
- Transmisión peer-to-peer
- Señalización a través de WebSocket
- Servidores STUN de Google para conectividad

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor:
1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📝 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.

## 🐛 Problemas Conocidos

- La aplicación requiere HTTPS en producción para funcionar con WebRTC
- Algunos navegadores pueden requerir permisos adicionales para compartir pantalla
- El límite de 4 u 5 participantes por sala es configurable en el código

## 📞 Soporte

Si encuentras algún problema o tienes preguntas, por favor crea un issue en el repositorio.

---

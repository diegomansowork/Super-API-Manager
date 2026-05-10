# Super API Manager

Herramienta de sincronización y análisis para WSO2 API Manager 4.x.

## Arranque rápido

```bash
# Compilar todo (backend + frontend embebido)
mvn package -DskipTests

# Ejecutar
java -jar target/super-api-manager-1.0.0.jar

# Abrir en el navegador
open http://localhost:8080
```

## Requisitos

- Java 21+
- Maven 3.6+
- Node 18+ (solo para compilar, no para ejecutar)

## Configuración de WSO2 APIM

En WSO2 APIM, crear un cliente OAuth2 con los siguientes scopes:
- `apim:api_view`
- `apim:api_manage`

En la UI de Super API Manager → **Configuration** → Add Environment:
- **Host**: hostname del APIM (sin protocolo)
- **Port**: 9443 (por defecto)
- **Client ID / Client Secret**: credenciales OAuth2
- **APIM Version**: seleccionar la versión del entorno (mapea automáticamente a la versión correcta del Publisher API)

## Versiones de WSO2 APIM soportadas

| APIM Version | Publisher REST API |
|---|---|
| 4.0.0 | v2 |
| 4.1.0 | v3 |
| 4.2.0 | v4 |
| 4.3.0 | v4 |
| 4.4.0 | v4 |

## Base de datos

H2 file-based, persiste en `./data/super-api-manager.mv.db`.  
Consola H2 disponible en: http://localhost:8080/h2-console  
JDBC URL: `jdbc:h2:file:./data/super-api-manager`

## Estructura del proyecto

```
super-api-manager/
├── pom.xml                          # Maven build
├── src/main/java/com/wso2/superapimanager/
│   ├── model/                       # Entidades JPA
│   ├── repository/                  # Spring Data repos
│   ├── client/                      # Cliente WSO2 APIM (OAuth2 + REST)
│   ├── service/                     # Lógica de negocio
│   ├── controller/                  # REST API interna
│   └── config/                      # Configuración Spring
├── src/main/resources/
│   └── application.properties
└── frontend/                        # React + TypeScript
    └── src/
        ├── pages/Dashboard.tsx      # 4 gráficas interactivas
        ├── pages/Configuration.tsx  # Gestión de entornos + sync
        └── pages/Logs.tsx           # Log de comunicaciones HTTP
```

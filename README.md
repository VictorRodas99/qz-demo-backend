# QZ Tray — Configuración de Impresión Silenciosa con Certificado Autofirmado

Guía de implementación para habilitar impresión sin popups mediante firma criptográfica con certificado autofirmado. No requiere licencia premium de QZ Tray.

---

## Requisitos

- [OpenSSL](https://www.openssl.org/) instalado en el servidor
- Backend con **Node.js / Express** por ej (puede ser cualquier backend tho)
- QZ Tray instalado en cada PC cliente
- El certificado público (`digital-certificate.crt`) accesible vía HTTP desde el frontend

---

## 1. Generación del par de claves

Ejecutar en el servidor:

```bash
openssl req -newkey rsa:2048 -nodes -keyout private-key.pem -x509 -days 3650 -out digital-certificate.crt -subj "/CN=tudominio.com"
```

Reemplazar `tudominio.com` por el dominio o IP real desde donde se conectará la aplicación web. Para entornos de desarrollo local, usar `localhost`.

> **Nota:** El campo `Common Name` (`/CN=`) es **obligatorio**. QZ Tray rechazará cualquier certificado donde este campo esté vacío, arrojando `CertificateException: Common Name cannot be blank`.

Esto produce dos archivos:

| Archivo                   | Uso                      | Ubicación                                        |
| ------------------------- | ------------------------ | ------------------------------------------------ |
| `private-key.pem`         | Firma de peticiones      | Solo en el servidor. Nunca exponer públicamente. |
| `digital-certificate.crt` | Verificación por QZ Tray | Servidor + PC cliente                            |

---

## 2. Configuración de confianza en la PC cliente

QZ Tray no confía en certificados autofirmados por defecto. Se debe registrar el certificado en cada PC cliente mediante uno de los siguientes métodos:

**Método automático (recomendado para despliegues masivos):**

Renombrar `digital-certificate.crt` a `override.crt` y copiarlo en:

```
C:\Program Files\QZ Tray\override.crt
```

Reiniciar QZ Tray. El certificado quedará registrado automáticamente.

**Método manual:**

Abrir QZ Tray → _Advanced_ → _Site Manager_ → botón `+` → seleccionar `digital-certificate.crt`.

> **Nota:** El método con `override.crt` es preferible en contextos de onboarding donde se busca minimizar la intervención manual del usuario final.

---

## 3. Configuración del frontend (JavaScript)

Antes de invocar `qz.websocket.connect()`, configurar las promesas de seguridad:

```javascript
// Proveer el certificado público a QZ Tray
qz.security.setCertificatePromise(function (resolve, reject) {
  fetch('/certs/digital-certificate.crt', {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache' }
  })
    .then((res) =>
      res.ok ? res.text() : Promise.reject('Error al obtener el certificado')
    )
    .then(resolve)
    .catch(reject)
})

// Definir algoritmo de firma (debe coincidir con el backend)
qz.security.setSignatureAlgorithm('SHA512')

// Delegar la firma al backend
qz.security.setSignaturePromise(function (toSign) {
  return function (resolve, reject) {
    fetch('/api/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ request: toSign })
    })
      .then((res) => (res.ok ? res.text() : Promise.reject('Error al firmar')))
      .then(resolve)
      .catch(reject)
  }
})
```

> **Nota:** El certificado público puede servirse como archivo estático. No existe riesgo de seguridad en su exposición.

---

## 4. Configuración del backend (Express / Node.js)

```javascript
const express = require('express')
const crypto = require('crypto')
const fs = require('fs')

const app = express()
const privateKey = fs.readFileSync('ruta/a/private-key.pem', 'utf8')

app.use(express.json())

app.post('/api/sign', (req, res) => {
  try {
    const signer = crypto.createSign('SHA512')
    signer.update(req.body.request)
    const signature = signer.sign(privateKey, 'base64')

    // QZ Tray exige respuesta en texto plano
    res.type('text/plain').send(signature)
  } catch (err) {
    console.error('Error al firmar:', err)
    res.status(500).send('Error al firmar el mensaje')
  }
})
```

> **Nota:** El algoritmo declarado en `crypto.createSign()` debe ser idéntico al configurado en `qz.security.setSignatureAlgorithm()` en el frontend. Una discrepancia resultará en firma inválida sin mensaje de error descriptivo.

---

## Flujo completo

```
Frontend          Backend (Express)        QZ Tray (PC cliente)
   |                     |                         |
   |-- solicitud ------->|                         |
   |<-- hash a firmar ---|                         |
   |-- hash ------------>|                         |
   |<-- firma (base64) --|                         |
   |-- {datos + firma} -------------------------->|
   |                                   verifica con override.crt
   |<--------------------------------------------|
                                       imprime sin popup
```

---

## Consideraciones de seguridad

- `private-key.pem` **nunca** debe ser versionado en el repositorio. Agregarlo a `.gitignore`.
- Servir `digital-certificate.crt` únicamente sobre HTTPS en producción.
- El certificado tiene una validez de 10 años con el comando provisto (`-days 3650`). Documentar la fecha de vencimiento para renovación oportuna.

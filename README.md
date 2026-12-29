# Firebase Collections

Firebase Collections es una demostración web creada con Astro y Firebase para validar el inicio de sesión con Google y el control de acceso por roles.

La aplicación autentica usuarios, consulta el registro de autorización en Firestore y muestra una interfaz de exportación con datos de ejemplo. No consulta colecciones reales ni genera archivos.

## Estado actual

| Estado | Funcionalidad |
| --- | --- |
| Implementado | Inicio de sesión con Google y persistencia de sesión |
| Implementado | Verificación de usuarios mediante la colección `allowusers` |
| Implementado | Roles `admin`, `editor` y `viewer` |
| Implementado | Interfaz demostrativa de `/export` |
| Implementado | Catálogo público de proyectos Firebase actualizado por GitHub Actions |
| No disponible | Lectura real de colecciones de Firestore |
| No disponible | Generación o descarga de CSV, JSON o Excel |

La exportación y las selecciones mostradas en la interfaz son capacidades futuras. Actualmente, el botón de demostración no lee ni modifica datos.

## Tecnologías

- Astro 7
- Firebase JS SDK 13
- Firebase Authentication con Google
- Cloud Firestore
- Firebase Management API para generar el catálogo público de proyectos
- TypeScript
- Firebase CLI

## Requisitos

- Node.js 22.23.4 o superior
- npm
- Proyecto de Firebase
- Proveedor Google habilitado en Firebase Authentication
- Base de datos de Firestore

## Inicio rápido

### 1. Obtener e instalar el proyecto

```bash
git clone https://github.com/vex-tse/export-collections-firebase.git
cd export-collections-firebase
npm install
```

### 2. Configurar Firebase

Copia `.env.example` como `.env` en la raíz del proyecto y completa los valores
desde la configuración de la aplicación web en Firebase:

```dotenv
PUBLIC_FIREBASE_API_KEY=
PUBLIC_FIREBASE_AUTH_DOMAIN=
PUBLIC_FIREBASE_PROJECT_ID=
PUBLIC_FIREBASE_APP_ID=
```

Se requieren las cuatro variables. Si falta alguna, el botón de inicio de sesión
permanece deshabilitado y la página muestra un aviso de configuración.

Estas variables deben pertenecer a la aplicación web configurada en Firebase.
Aunque la configuración web es pública, no publiques archivos `.env`; tampoco
incluyas credenciales privadas o de administrador. Las variables públicas no
sustituyen las reglas de seguridad.

### 3. Configurar Google Authentication

En Firebase Authentication:

1. Habilita el proveedor **Google**.
2. Autoriza los dominios utilizados por el entorno de desarrollo y los entornos de despliegue.

### 4. Crear un usuario autorizado

La aplicación consulta exactamente un documento en `allowusers` que cumpla estas condiciones:

- `uid` es un `string` igual al UID del usuario autenticado en Firebase Authentication.
- `active` es un `boolean` con valor `true`.
- `role` es uno de estos valores: `admin`, `editor` o `viewer`.
- El correo de Google está verificado.

Ejemplo representativo:

```json
{
  "uid": "<UID_DE_FIREBASE_AUTH>",
  "active": true,
  "role": "admin"
}
```

No se incluyen valores reales de usuarios o credenciales.

La colección `allowusers` se administra fuera de esta aplicación, por ejemplo
desde Firebase Console o herramientas administrativas confiables. Las reglas
prohíben que el cliente cree, actualice o elimine esos documentos; la app solo
consulta el documento del usuario autenticado.

### 5. Ejecutar el proyecto

```bash
npm run dev
```

Astro inicia normalmente el sitio en `http://localhost:4321`.

```bash
npm run build
npm run preview
```

`npm run build` genera la compilación de producción y `npm run preview` permite previsualizarla localmente.

### Catálogo de proyectos Firebase

`/export` carga `public/data/firebase-projects.json` tanto en localhost como en producción. La lista se genera desde Firebase Management API y solo contiene proyectos activos accesibles a la identidad del refresh token; esto no implica que la identidad tenga necesariamente el rol Owner. La selección es informativa y no concede acceso a Firestore.

La sincronización se ejecuta manualmente desde **Actions → Sync Firebase project catalog → Run workflow** o automáticamente cada lunes. Para habilitarla:

1. Habilita Firebase Management API en el proyecto de Google Cloud usado para OAuth.
2. Para una automatización de una sola cuenta, crea una aplicación OAuth en **Personal mode**, con la cuenta propietaria designada como creadora. Este modo es exclusivo de esa cuenta y no puede convertirse luego a External o Internal. No uses External en **Testing**: Google hace caducar sus refresh tokens a los siete días para scopes distintos al subconjunto de perfil/correo.
3. Autoriza el scope mínimo `https://www.googleapis.com/auth/firebase.readonly` y obtén un refresh token para uso offline con el cliente OAuth de esa aplicación. No realices el flujo OAuth desde localhost.
4. Guarda `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` y `GOOGLE_OAUTH_REFRESH_TOKEN` como **GitHub Actions secrets** del repositorio. No los añadas a `.env`, al JSON ni al código.
5. Asegúrate de que Actions tenga permiso de escritura de contenido para que el workflow pueda versionar el JSON actualizado.

El modo Personal evita el vencimiento de siete días de Testing, pero no hace que un refresh token sea indefinido: Google indica que puede dejar de funcionar si se revoca, permanece sin uso por seis meses, se excede el límite de tokens de la cuenta/cliente o una política de Google Workspace lo invalida. Si deja de funcionar, vuelve a autorizar la cuenta y actualiza el secret. `OWNER_GOOGLE_EMAIL` no es necesario: la identidad la determina el refresh token, y no se solicita un scope adicional para verificar un correo.

Consulta la [guía de OAuth de Google](https://support.google.com/cloud/answer/15549945) para el modo Personal y la [documentación de caducidad de tokens](https://developers.google.com/identity/protocols/oauth2#expiration) para sus excepciones y límites.

## Uso

1. Abre la página principal.
2. Selecciona **Continuar con Google**.
3. Firebase Authentication verifica el usuario.
4. La aplicación consulta su documento en `allowusers`.
5. Si está autorizado, redirige a `/export`.
6. En la vista demostrativa se muestran el usuario, su rol y las opciones de ejemplo.
7. Selecciona **Cerrar sesión** para finalizar la sesión.

### Roles

| Rol | Comportamiento actual |
| --- | --- |
| `admin` | Accede e interactúa con la vista demostrativa |
| `editor` | Accede e interactúa con la vista demostrativa |
| `viewer` | Accede a la vista, pero la acción de exportación se deshabilita |

## Reglas de Firestore

El archivo [firestore.rules](./firestore.rules) permite que un usuario autenticado lea el documento de `allowusers` cuyo campo `uid` coincida con su propia identidad. La creación, modificación y eliminación desde el cliente están prohibidas.

Tener el archivo en este repositorio no significa que ya esté activo en Firebase.
Para publicar las reglas desde la raíz del repositorio, instala Firebase CLI de
forma global y autentícate con una cuenta que tenga permiso para desplegar reglas:

```bash
npm install -g firebase-tools
firebase login
```

Luego ejecuta el script npm con el ID exacto del proyecto de destino. El ejemplo
publica el archivo [firestore.rules](./firestore.rules) en `base-de-pruebas-aagb`:

```bash
npm run deploy:rules -- --project base-de-pruebas-aagb
```

El script ejecuta `firebase deploy --only firestore:rules`, que compila y publica
las reglas directamente en Firestore sin necesidad de presionar el botón de
publicación en Firebase Console. Para otro proyecto, reemplaza el ID del ejemplo
por el ID correspondiente. Después del despliegue, puedes verificar el estado en
Firebase Console.

## Arquitectura

- `src/pages/index.astro` presenta el inicio de sesión.
- `src/pages/export.astro` verifica la sesión, carga el catálogo público y muestra la interfaz demostrativa.
- `src/lib/firebase/config.ts` valida la configuración e inicializa Firebase de forma diferida.
- `src/lib/firebase.ts` reexporta la API de configuración de Firebase.
- `src/lib/firebase/auth.ts` inicia sesión y valida el usuario contra `allowusers`.
- `scripts/sync-firebase-projects.mjs` renueva el token OAuth y obtiene las páginas del catálogo desde Firebase Management API.
- `.github/workflows/sync-firebase-projects.yml` programa la sincronización y versiona cambios en el JSON.
- `public/data/firebase-projects.json` contiene el catálogo público que consume la web.
- `firestore.rules` controla el acceso a los documentos de autorización.

Flujo principal:

```mermaid
flowchart LR
    Usuario --> Google
    Google --> Auth[Firebase Authentication]
    Auth --> Allowusers
    Allowusers -->|Autorizado| Export[/export]
    Allowusers -->|No autorizado| Logout[Cerrar sesión]
```

## Seguridad

- Nunca publiques la configuración privada ni las credenciales de administrador.
- `/export` es HTML público. La comprobación de la lista blanca se ejecuta en el navegador y solo controla la navegación de esta demostración; no protege los datos.
- Antes de leer colecciones reales, exige autorización en las reglas de Firestore o en el servidor. Ocultar controles o redirigir desde el cliente no es una medida de protección de datos.
- Las reglas actuales no permiten escrituras de `allowusers` desde el cliente.
- El rol mostrado en la interfaz no sustituye las reglas de seguridad.

## Pruebas y calidad

El proyecto no configura actualmente un framework de pruebas ni linting. Para
revisar los componentes Astro y el código TypeScript ejecuta:

```bash
npx astro check
```

Este comando utiliza `@astrojs/check` y `typescript`, incluidos como dependencias
de desarrollo del proyecto.

Para generar la compilación de producción:

```bash
npm run build
```

## Solución de problemas

### Falta una variable de Firebase

Confirma que `.env` contiene `PUBLIC_FIREBASE_API_KEY`,
`PUBLIC_FIREBASE_AUTH_DOMAIN`, `PUBLIC_FIREBASE_PROJECT_ID` y
`PUBLIC_FIREBASE_APP_ID`. Si falta una variable, la página muestra un aviso y
mantiene deshabilitado el botón de inicio de sesión.

### El usuario no puede iniciar sesión

Comprueba que el proveedor Google esté habilitado y que el dominio local o desplegado esté autorizado en Firebase Authentication.

### El usuario aparece como no autorizado

La página diferencia entre un UID que no tiene registro en `allowusers`, una cuenta sin correo válido o registro activo y un registro cuyo rol falta o no es `admin`, `editor` o `viewer`. Comprueba esos datos en el documento de autorización. El rol `viewer` sigue teniendo acceso de solo lectura.

Si se cierra la ventana de Google antes de terminar el proceso, la página muestra un aviso específico y permite volver a intentarlo.

### Firebase CLI no publica las reglas

Comprueba que el proyecto CLI seleccionado sea el correcto y que [firebase.json](./firebase.json) referencie [firestore.rules](./firestore.rules).

## Historial y licencia

Los cambios recientes se documentan en [CHANGELOG.md](./CHANGELOG.md).

No se ha definido una licencia. Hasta que exista una licencia publicada, la distribución o reutilización del proyecto no debe asumirse como permitida.

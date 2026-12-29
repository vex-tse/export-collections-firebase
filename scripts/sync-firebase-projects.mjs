import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const PROJECTS_URL = 'https://firebase.googleapis.com/v1beta1/projects';
const OUTPUT_PATH = fileURLToPath(
	new URL('../public/data/firebase-projects.json', import.meta.url),
);

function getRequiredEnvironmentVariable(name) {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Falta la variable de entorno ${name}.`);
	}
	return value;
}

function isRecord(value) {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function getAccessToken(clientId, clientSecret, refreshToken) {
	const body = new URLSearchParams({
		client_id: clientId,
		client_secret: clientSecret,
		refresh_token: refreshToken,
		grant_type: 'refresh_token',
	});
	const response = await fetch(TOKEN_URL, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body,
	});

	if (!response.ok) {
		throw new Error(`La renovación del token OAuth falló (HTTP ${response.status}).`);
	}

	const result = await response.json();
	if (!isRecord(result) || typeof result.access_token !== 'string' || !result.access_token) {
		throw new Error('La respuesta OAuth no contiene un access token válido.');
	}

	return result.access_token;
}

async function getFirebaseProjects(accessToken) {
	const projectsById = new Map();
	const seenPageTokens = new Set();
	let pageToken;

	do {
		const url = new URL(PROJECTS_URL);
		url.searchParams.set('pageSize', '100');
		if (pageToken) {
			url.searchParams.set('pageToken', pageToken);
		}

		const response = await fetch(url, {
			headers: { Authorization: `Bearer ${accessToken}` },
		});
		if (!response.ok) {
			throw new Error(`La consulta a Firebase Management API falló (HTTP ${response.status}).`);
		}

		const result = await response.json();
		if (!isRecord(result) || !Array.isArray(result.results)) {
			throw new Error('La respuesta de Firebase Management API no tiene una lista de proyectos válida.');
		}

		for (const project of result.results) {
			if (!isRecord(project) || project.state !== 'ACTIVE') {
				continue;
			}

			if (typeof project.projectId !== 'string' || !project.projectId.trim()) {
				continue;
			}

			const projectId = project.projectId.trim();
			const displayName =
				typeof project.displayName === 'string' && project.displayName.trim()
					? project.displayName.trim()
					: projectId;

			projectsById.set(projectId, { projectId, displayName });
		}

		pageToken =
			typeof result.nextPageToken === 'string' && result.nextPageToken
				? result.nextPageToken
				: undefined;
		if (pageToken && seenPageTokens.has(pageToken)) {
			throw new Error('Firebase Management API devolvió un token de paginación repetido.');
		}
		if (pageToken) {
			seenPageTokens.add(pageToken);
		}
	} while (pageToken);

	return [...projectsById.values()].sort((left, right) =>
		left.projectId < right.projectId ? -1 : left.projectId > right.projectId ? 1 : 0,
	);
}

async function main() {
	if (process.env.GITHUB_ACTIONS !== 'true') {
		throw new Error('La sincronización OAuth solo está permitida dentro de GitHub Actions.');
	}

	const clientId = getRequiredEnvironmentVariable('GOOGLE_OAUTH_CLIENT_ID');
	const clientSecret = getRequiredEnvironmentVariable('GOOGLE_OAUTH_CLIENT_SECRET');
	const refreshToken = getRequiredEnvironmentVariable('GOOGLE_OAUTH_REFRESH_TOKEN');
	const accessToken = await getAccessToken(clientId, clientSecret, refreshToken);
	const projects = await getFirebaseProjects(accessToken);

	await mkdir(new URL('../public/data/', import.meta.url), { recursive: true });
	await writeFile(OUTPUT_PATH, `${JSON.stringify({ projects }, null, 2)}\n`, 'utf8');
	console.info(`Catálogo Firebase actualizado: ${projects.length} proyectos activos.`);
}

main().catch((error) => {
	console.error(
		'No se pudo sincronizar el catálogo de proyectos Firebase:',
		error instanceof Error ? error.message : 'Error desconocido.',
	);
	process.exitCode = 1;
});

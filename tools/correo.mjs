// Cifra un correo para _data/correo.yml. La clave es la respuesta a la pregunta del formulario de contacto.
// Uso: CORREO=... RESPUESTA=... node tools/correo.mjs > _data/correo.yml
import { webcrypto as c } from 'node:crypto';
const { CORREO, RESPUESTA } = process.env;
if (!CORREO || !RESPUESTA) { console.error('Faltan CORREO y RESPUESTA'); process.exit(1); }
const enc = new TextEncoder(), b64 = (b) => Buffer.from(b).toString('base64'), ROUNDS = 600000;
const norm = (s) => s.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();
const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
const raw = await c.subtle.importKey('raw', enc.encode(norm(RESPUESTA)), 'PBKDF2', false, ['deriveKey']);
const key = await c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
// Relleno a 64 caracteres para no revelar la longitud.
const data = await c.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(CORREO.padEnd(64)));
console.log(`salt: "${b64(salt)}"\niv: "${b64(iv)}"\ndata: "${b64(data)}"\nrounds: ${ROUNDS}`);

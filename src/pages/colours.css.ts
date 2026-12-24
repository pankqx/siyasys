import { colourSheet } from '../lib/palette.ts';
export const GET = () => new Response(colourSheet(), { headers: { 'content-type': 'text/css' } });

import { NextRequest } from 'next/server';
import { handleArchive } from '@/lib/videoArchive';

export function GET(req: NextRequest) { return handleArchive(req, 'pov'); }
export function POST(req: NextRequest) { return handleArchive(req, 'pov'); }

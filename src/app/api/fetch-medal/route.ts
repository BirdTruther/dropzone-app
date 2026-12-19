import { NextRequest } from 'next/server';
import { handleArchive } from '@/lib/videoArchive';

export function GET(req: NextRequest) { return handleArchive(req, 'medal'); }
export function POST(req: NextRequest) { return handleArchive(req, 'medal'); }

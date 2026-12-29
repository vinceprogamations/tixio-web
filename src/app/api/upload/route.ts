import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { withRateLimit } from '@/utils/rateLimiter';
import { createErrorResponse } from '@/utils/apiErrorHandler';
import { logger } from '@/utils/logger';
import { getRequestUid } from '@/lib/request-auth';

// O SDK do Cloudinary VAI LER AUTOMATICAMENTE
// as variáveis de ambiente que você colocou no .env.local.
// Você não precisa escrever as chaves aqui!
cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function handleUpload(request: Request) {
  try {
    if (!(await getRequestUid(request))) {
      return NextResponse.json({ success: false, error: "Faça login para enviar imagens" }, { status: 401 });
    }

    const data = await request.formData();
    const file: File | null = data.get('file') as unknown as File;

    if (!file) {
      return NextResponse.json({ success: false, error: "Nenhum arquivo enviado" }, { status: 400 });
    }

    // Validação de tamanho (ex: 5MB) - Proteção para sua conta
    if (file.size > 5 * 1024 * 1024) { // 5 MB
      return NextResponse.json({ success: false, error: "Arquivo muito grande (max 5MB)" }, { status: 400 });
    }

    // Validação de tipo
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
       return NextResponse.json({ success: false, error: "Tipo de arquivo não suportado" }, { status: 400 });
    }

    // Converte o arquivo para um buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Converte o buffer para base64 para enviar ao Cloudinary
    const dataUri = `data:${file.type};base64,${buffer.toString('base64')}`;

    // Faz o upload para o Cloudinary
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: "tixio-events", // Cria uma pasta no Cloudinary para organizar
    });

    // Retorna a URL da imagem
    return NextResponse.json({ success: true, url: result.secure_url });

  } catch (error) {
    logger.error("Erro no upload para Cloudinary", error, {});
    return createErrorResponse(error, 500, 'UPLOAD_ERROR');
  }
}

// Aplicar rate limiting: 10 requisições por minuto por IP (uploads são pesados)
export const POST = withRateLimit(async (req: Request) => {
  return handleUpload(req);
}, {
  maxRequests: 10,
  windowMs: 60 * 1000, // 1 minuto
});


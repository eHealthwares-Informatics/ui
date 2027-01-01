import { conversationApi } from '@/lib/conversation-api';

export const MAX_DISPLAY_PICTURE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_DISPLAY_PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** Upload a clinician sign-up display picture and return its public URL. */
export async function uploadSignupDisplayPicture(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file, file.name);
  const response = await conversationApi.post<{ url?: string }>('/uploads', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const url = response.data?.url;
  if (!url) {
    throw new Error('Upload did not return an image URL');
  }
  return url;
}

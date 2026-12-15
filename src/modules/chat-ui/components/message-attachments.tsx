import { Box, Button, Stack } from '@mantine/core';
import { FileText } from 'lucide-react';
import type { ExchangeMessageAttachment } from '../types';

function isImageAttachment(attachment: ExchangeMessageAttachment): boolean {
  if (attachment.mimeType?.toLowerCase()?.startsWith('image/')) {
    return true;
  }
  if (!attachment.mimeType) {
    return (
      attachment.documentType === 'image' || Boolean(attachment.data?.startsWith('data:image'))
    );
  }
  return false;
}

/**
 * Renders message attachments inside a chat bubble: images are shown inline
 * (outbound media such as invoices / prescriptions), anything else becomes a
 * download link. Shared by the admin chat UI so delivered media and inbound
 * uploads render the same way.
 */
export function ChatMessageAttachments({
  attachments,
  align = 'left',
}: {
  attachments?: ExchangeMessageAttachment[];
  align?: 'left' | 'right';
}) {
  if (!attachments?.length) {
    return null;
  }

  return (
    <Stack
      align={align === 'right' ? 'flex-end' : 'flex-start'}
      gap={6}
      mb={6}
      data-testid="chat-message-attachments"
    >
      {attachments.map((attachment, index) => {
        const src = attachment.url ?? attachment.data;
        if (!src) {
          return null;
        }
        if (isImageAttachment(attachment)) {
          return (
            <Box
              key={index}
              component="img"
              src={src}
              alt={attachment.fileName ?? 'attachment'}
              data-testid={`chat-message-attachment-image-${index}`}
              style={{
                maxWidth: '100%',
                maxHeight: 220,
                borderRadius: 8,
                display: 'block',
                objectFit: 'contain',
              }}
            />
          );
        }
        return (
          <Button
            key={index}
            component="a"
            data-testid={`chat-message-attachment-link-${index}`}
            href={src}
            leftSection={<FileText size={14} />}
            radius="sm"
            rel="noreferrer"
            size="compact-sm"
            target="_blank"
            variant="light"
          >
            {attachment.fileName ?? 'Download attachment'}
          </Button>
        );
      })}
    </Stack>
  );
}

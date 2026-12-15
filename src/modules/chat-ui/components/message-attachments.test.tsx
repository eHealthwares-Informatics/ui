import { render, screen } from '@test-utils';
import { ChatMessageAttachments } from './message-attachments';

describe('ChatMessageAttachments', () => {
  it('renders image attachments inline', () => {
    render(
      <ChatMessageAttachments
        attachments={[
          {
            url: 'https://cdn.test/invoice.png',
            mimeType: 'image/png',
            fileName: 'invoice.png',
          },
        ]}
      />
    );

    const image = screen.getByRole('img', { name: 'invoice.png' });
    expect(image).toHaveAttribute('src', 'https://cdn.test/invoice.png');
  });

  it('renders data-URL images without an explicit mime type', () => {
    render(
      <ChatMessageAttachments
        attachments={[{ data: 'data:image/png;base64,AAAA', fileName: 'rx.png' }]}
      />
    );

    expect(screen.getByRole('img', { name: 'rx.png' })).toBeInTheDocument();
  });

  it('renders non-image attachments as download links', () => {
    render(
      <ChatMessageAttachments
        attachments={[
          {
            url: 'https://cdn.test/letter.pdf',
            mimeType: 'application/pdf',
            fileName: 'letter.pdf',
          },
        ]}
      />
    );

    const link = screen.getByTestId('chat-message-attachment-link-0');
    expect(link).toHaveAttribute('href', 'https://cdn.test/letter.pdf');
    expect(link).toHaveTextContent('letter.pdf');
  });

  it('renders nothing when there are no attachments', () => {
    render(<ChatMessageAttachments attachments={[]} />);
    expect(screen.queryByTestId('chat-message-attachments')).not.toBeInTheDocument();
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { MessageInput } from './MessageInput';

describe('MessageInput', () => {
  it('sends with Enter and keeps Shift+Enter as a newline', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const onTyping = vi.fn();

    render(<MessageInput disabled={false} onSend={onSend} onTyping={onTyping} />);

    const textbox = screen.getByRole('textbox', { name: '메시지 입력' });
    await user.type(textbox, 'hello{Shift>}{Enter}{/Shift}world');
    expect(textbox).toHaveValue('hello\nworld');

    await user.keyboard('{Enter}');
    expect(onSend).toHaveBeenCalledWith('hello\nworld');
    expect(textbox).toHaveValue('');
  });

  it('disables sending while disconnected', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

    render(<MessageInput disabled={true} onSend={onSend} onTyping={vi.fn()} />);
    await user.type(screen.getByRole('textbox', { name: '메시지 입력' }), 'hello');

    expect(screen.getByRole('button', { name: '메시지 보내기' })).toBeDisabled();
  });

  it('does not send while a Korean IME composition is being committed', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    render(<MessageInput disabled={false} onSend={onSend} onTyping={vi.fn()} />);
    const textbox = screen.getByRole('textbox', { name: '메시지 입력' });

    await user.type(textbox, 'ㅎㅇㅎㅇ');
    fireEvent.compositionStart(textbox);
    fireEvent.keyDown(textbox, { key: 'Enter', code: 'Enter', keyCode: 229 });
    fireEvent.compositionEnd(textbox);

    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(textbox, { key: 'Enter', code: 'Enter' });
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith('ㅎㅇㅎㅇ');
  });
});

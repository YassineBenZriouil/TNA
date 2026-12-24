import { useState, type ReactNode } from 'react';
import { Box, Button, Caption, Kbd, Modal, Text, TextArea, TextInput, useFocusManager, useInput } from '@ybz/y-tui';
import type { Note, NoteInput } from '../../types/note.js';
import { noteTitle } from '../format.js';

/** New / edit note. Enter in the title moves to the body; Ctrl+S saves; Esc cancels. */
export function NoteDialog({
  note,
  onSave,
  onCancel,
}: {
  /** The note being edited, or undefined for a new one. */
  note?: Note | undefined;
  onSave: (input: NoteInput) => void;
  onCancel: () => void;
}): ReactNode {
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.content ?? '');
  const [error, setError] = useState<string | null>(null);
  const focus = useFocusManager();

  const save = (): void => {
    if (title.trim() === '' && body.trim() === '') {
      setError('ERR: TITLE OR BODY REQUIRED.');
      return;
    }
    onSave({ title: title.trim(), content: body });
  };

  // Registered with the modal's trap, so it hears keys while the dialog is open.
  useInput((e) => {
    if (e.ctrl && e.key === 's') {
      e.stopPropagation();
      save();
    }
  });

  return (
    <Modal
      title={note === undefined ? 'NEW NOTE' : `EDIT NOTE ${note.id}`}
      onClose={onCancel}
      size="lg"
      footerLeft={
        error === null ? (
          <Box columnGap={1}>
            <Kbd>ctrl+s</Kbd>
            <Caption>SAVE</Caption>
            <Kbd>esc</Kbd>
            <Caption>CANCEL</Caption>
          </Box>
        ) : (
          <Text bold>{error}</Text>
        )
      }
      actions={
        <>
          <Button size="sm" onClick={onCancel}>
            CANCEL
          </Button>
          <Button size="sm" variant="primary" onClick={save}>
            SAVE
          </Button>
        </>
      }
    >
      <Box flexDirection="column" rowGap={1}>
        <TextInput
          label="TITLE"
          autoFocus
          value={title}
          onChange={(v) => {
            setTitle(v);
            setError(null);
          }}
          onSubmit={() => {
            focus.focusNext();
          }}
          placeholder="UNTITLED"
          maxLength={200}
        />
        <TextArea
          label="BODY"
          rows={8}
          value={body}
          onChange={(v) => {
            setBody(v);
            setError(null);
          }}
          onSubmit={save}
          placeholder="WRITE HERE. ENTER ADDS A LINE."
        />
      </Box>
    </Modal>
  );
}

/** Delete confirmation: the only place the danger colour appears. `y` confirms, `n` cancels. */
export function ConfirmDelete({ note, onConfirm, onCancel }: { note: Note; onConfirm: () => void; onCancel: () => void }): ReactNode {
  useInput((e) => {
    if (e.ctrl || e.meta) return;
    if (e.key === 'y') {
      e.stopPropagation();
      onConfirm();
    } else if (e.key === 'n') {
      e.stopPropagation();
      onCancel();
    }
  });
  return (
    <Modal
      title={`DELETE NOTE ${note.id}?`}
      description={`"${noteTitle(note)}" WILL BE GONE FOR GOOD.`}
      onClose={onCancel}
      size="sm"
      width={48}
      actions={
        <>
          <Button size="sm" autoFocus onClick={onCancel}>
            KEEP
          </Button>
          <Button size="sm" variant="danger" onClick={onConfirm}>
            DELETE
          </Button>
        </>
      }
      footerLeft={<Caption>Y / N</Caption>}
    />
  );
}

const KEYS: readonly (readonly [string, string])[] = [
  ['↑↓  j k', 'MOVE'],
  ['g  G', 'FIRST / LAST'],
  ['n', 'NEW NOTE'],
  ['e  enter', 'EDIT NOTE'],
  ['d', 'DELETE NOTE'],
  ['/', 'SEARCH (LIVE)'],
  ['esc', 'CLEAR SEARCH'],
  [':', 'COMMAND BAR'],
  ['t', 'CYCLE THEME'],
  ['?', 'THIS HELP'],
  ['q', 'QUIT'],
];

const COMMANDS: readonly (readonly [string, string])[] = [
  [':new "T" "B"', 'CREATE'],
  [':list', 'SHOW ALL'],
  [':delete <id>', 'DELETE'],
  [':search <text>', 'FILTER'],
  [':theme list', 'THEMES'],
  [':theme <name>', 'SET THEME'],
  [':ytui set theme <n>', 'SET THEME'],
  [':help', 'THIS HELP'],
  [':q', 'QUIT'],
];

function Rows({ rows, keyWidth }: { rows: readonly (readonly [string, string])[]; keyWidth: number }): ReactNode {
  return (
    <Box flexDirection="column">
      {rows.map(([key, label]) => (
        <Box key={key} height={1}>
          <Box width={keyWidth} flexShrink={0}>
            <Text bold>{key}</Text>
          </Box>
          <Text color="textMuted">{label}</Text>
        </Box>
      ))}
    </Box>
  );
}

export function HelpOverlay({ version, onClose }: { version: string; onClose: () => void }): ReactNode {
  useInput((e) => {
    if (e.ctrl || e.meta) return;
    if (e.key === '?' || e.key === 'q') {
      e.stopPropagation();
      onClose();
    }
  });
  return (
    <Modal
      title="HELP"
      description="KEYS WORK FROM THE LIST. COMMANDS RUN FROM THE : BAR."
      onClose={onClose}
      size="lg"
      footerLeft={<Caption>{`TNA v${version} · BUILT ON Y-TUI · yassine.benzriouil.com`}</Caption>}
      actions={
        <Button size="sm" autoFocus onClick={onClose}>
          CLOSE
        </Button>
      }
    >
      <Box columnGap={4}>
        <Box flexDirection="column" rowGap={1}>
          <Text bold>KEYS</Text>
          <Rows rows={KEYS} keyWidth={10} />
        </Box>
        <Box flexDirection="column" rowGap={1}>
          <Text bold>COMMANDS</Text>
          <Rows rows={COMMANDS} keyWidth={22} />
        </Box>
      </Box>
    </Modal>
  );
}

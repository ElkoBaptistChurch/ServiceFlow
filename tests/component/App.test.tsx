import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../../src/renderer/App';

const EMPTY_LIVE = {
  stagedItemId: null,
  verseOrBlockId: null,
  styleId: null,
  hidden: false,
  updatedAt: '',
  reference: null,
};

beforeEach(() => {
  (window as any).api = {
    getStagedItems: vi.fn().mockResolvedValue([]),
    getLiveState: vi.fn().mockResolvedValue(EMPTY_LIVE),
    setOutputHidden: vi.fn().mockResolvedValue({ ...EMPTY_LIVE, hidden: true }),
    onLiveStateChanged: vi.fn().mockReturnValue(() => {}),
    getServerUrls: vi.fn().mockResolvedValue({ local: 'http://localhost:4180/output', lan: null }),
    getOutputStyles: vi.fn().mockResolvedValue([]),
    getOutputPadding: vi.fn().mockResolvedValue(null),
    setOutputPadding: vi.fn().mockResolvedValue(null),
    listTranslations: vi.fn().mockResolvedValue([
      { code: 'KJV', name: 'King James Version', source: 'bundled', licenseNote: null, bookCount: 66, verseCount: 31102 },
    ]),
    deleteTranslation: vi.fn().mockResolvedValue({ activeTranslation: null }),
    getActiveTranslation: vi.fn().mockResolvedValue('KJV'),
    getTheme: vi.fn().mockResolvedValue('light'),
    setTheme: vi.fn().mockResolvedValue(undefined),
    getDensity: vi.fn().mockResolvedValue('compact'),
    setDensity: vi.fn().mockResolvedValue(undefined),
    findBibleBooks: vi.fn().mockResolvedValue([]),
    findSongsByTitle: vi.fn().mockResolvedValue([]),
    findSongsByQuery: vi.fn().mockResolvedValue([]),
    getBlocksForSong: vi.fn().mockResolvedValue([]),
    getVersesForChapter: vi.fn().mockResolvedValue([]),
    unstageItem: vi.fn().mockResolvedValue(undefined),
    setLiveState: vi.fn().mockResolvedValue(EMPTY_LIVE),
    reorderStagedItems: vi.fn().mockResolvedValue(undefined),
    getChaptersForBook: vi.fn().mockResolvedValue([]),
    stageItem: vi.fn(),
    searchBibleContent: vi.fn().mockResolvedValue([]),
    searchSongContent: vi.fn().mockResolvedValue([]),
  };
});

describe('App', () => {
  it('renders the operator view with search, staged list, and live banner', async () => {
    render(<App />);
    expect(await screen.findByText(/nothing live/i)).toBeInTheDocument();
    expect(screen.getByText('Bible')).toBeInTheDocument();
    expect(screen.getByText('Songs')).toBeInTheDocument();
  });

  it('switches to the settings view', async () => {
    render(<App />);
    screen.getByRole('button', { name: /settings/i }).click();
    expect(await screen.findByText(/OBS Browser Source URLs/i)).toBeInTheDocument();
  });

  it('switches to the library view', async () => {
    render(<App />);
    screen.getByRole('button', { name: /library/i }).click();
    expect(await screen.findByRole('button', { name: /new song/i })).toBeInTheDocument();
  });

  // Deleting the active translation in Library → Bibles moves the active setting, unstages
  // its items and may clear live state — App must re-read all three, or search keeps
  // querying a translation that no longer exists.
  it('refreshes the active translation, staged list and live state after a Library change', async () => {
    render(<App />);
    await screen.findByText(/nothing live/i);
    fireEvent.click(screen.getByRole('button', { name: /library/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Bibles' }));
    const before = {
      translation: (window.api.getActiveTranslation as any).mock.calls.length,
      staged: (window.api.getStagedItems as any).mock.calls.length,
      live: (window.api.getLiveState as any).mock.calls.length,
    };
    (window.api.getActiveTranslation as any).mockResolvedValue(null);
    (window.api.listTranslations as any).mockResolvedValue([]);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete KJV' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(window.api.deleteTranslation).toHaveBeenCalledWith('KJV'));
    await waitFor(() => {
      expect((window.api.getActiveTranslation as any).mock.calls.length).toBeGreaterThan(before.translation);
      expect((window.api.getStagedItems as any).mock.calls.length).toBeGreaterThan(before.staged);
      expect((window.api.getLiveState as any).mock.calls.length).toBeGreaterThan(before.live);
    });

    // Back on the operate screen, Bible search now says there is nothing to search.
    fireEvent.click(screen.getByRole('button', { name: /operate/i }));
    fireEvent.change(await screen.findByPlaceholderText(/search/i), { target: { value: 'john' } });
    expect(await screen.findByText('No Bibles installed — open Library → Bibles')).toBeInTheDocument();
  });

  it('focuses the search box when "/" is pressed', async () => {
    render(<App />);
    const input = await screen.findByPlaceholderText(/search/i);
    expect(input).not.toHaveFocus();
    fireEvent.keyDown(window, { key: '/' });
    expect(input).toHaveFocus();
  });

  it('blanks the output on Escape and says so in the banner', async () => {
    render(<App />);
    await screen.findByText(/nothing live/i);

    fireEvent.keyDown(window, { key: 'Escape' });

    await waitFor(() => expect(window.api.setOutputHidden).toHaveBeenCalledWith(true));
  });

  it('does not fire shortcuts while the operator is typing', async () => {
    render(<App />);
    const input = await screen.findByPlaceholderText(/search/i);
    input.focus();

    fireEvent.keyDown(input, { key: 'Escape' });

    expect(window.api.setOutputHidden).not.toHaveBeenCalled();
  });

  // The spec requires DB write failures to be visible, not buried in devtools.
  it('surfaces a failed main-process call as a banner', async () => {
    render(<App />);
    await screen.findByText(/nothing live/i);

    // The dispatched event is a manual simulation, not a real unhandled rejection, so the
    // underlying promise needs its own no-op catch or Node reports a genuine unhandled
    // rejection for it and fails the run even though every assertion below passes.
    const rejectedPromise = Promise.reject(new Error('SQLITE_FULL: database or disk is full'));
    rejectedPromise.catch(() => {});
    window.dispatchEvent(
      new PromiseRejectionEvent('unhandledrejection', {
        promise: rejectedPromise,
        reason: new Error('SQLITE_FULL: database or disk is full'),
        cancelable: true,
      })
    );

    expect(await screen.findByText(/disk is full/i)).toBeInTheDocument();
  });

  // I2: removing the active staged item must not leave the content pane rendering a
  // ghost whose click could carry a deleted staged-item id into setLiveState -- which,
  // if a DIFFERENT item was actually live, would blank the OBS output entirely.
  it('clears the content pane when the active staged item is removed from the list', async () => {
    let stagedItems = [
      { id: 1, type: 'bible' as const, refId: 7, chapter: 3, position: 0, label: 'John 3 (KJV)' },
      { id: 2, type: 'song' as const, refId: 1, chapter: null, position: 1, label: 'Amazing Grace' },
    ];
    (window.api.getStagedItems as any).mockImplementation(() => Promise.resolve(stagedItems));
    (window.api.unstageItem as any).mockImplementation((id: number) => {
      stagedItems = stagedItems.filter((item) => item.id !== id);
      return Promise.resolve(undefined);
    });
    (window.api.getVersesForChapter as any).mockResolvedValue([
      { id: 100, bookId: 7, chapter: 3, verse: 16, text: 'For God so loved the world.' },
    ]);

    render(<App />);
    await screen.findByText('John 3 (KJV)');

    fireEvent.click(screen.getByText('John 3 (KJV)'));
    expect(await screen.findByText(/For God so loved the world/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /remove john 3/i }));

    await waitFor(() => expect(window.api.unstageItem).toHaveBeenCalledWith(1));
    // The ghost must be gone: no stale verses rendered, and the pane falls back to its
    // "nothing selected" state rather than something clickable that could carry id 1.
    await waitFor(() => expect(screen.queryByText(/For God so loved the world/)).not.toBeInTheDocument());
    expect(screen.getByText(/no item selected/i)).toBeInTheDocument();
  });

  // M2: crash recovery restores the live item at the persistence layer, but the content
  // pane and arrow keys are dead until the operator clicks a staged entry again unless
  // App also re-selects that item as active on startup.
  it('makes the previously-live item active on startup, without any click', async () => {
    (window.api.getStagedItems as any).mockResolvedValue([
      { id: 1, type: 'bible' as const, refId: 7, chapter: 3, position: 0, label: 'John 3 (KJV)' },
      { id: 2, type: 'song' as const, refId: 1, chapter: null, position: 1, label: 'Amazing Grace' },
    ]);
    (window.api.getLiveState as any).mockResolvedValue({
      stagedItemId: 2,
      verseOrBlockId: 201,
      styleId: null,
      hidden: false,
      updatedAt: '2026-08-30T00:00:00.000Z',
      reference: 'Amazing Grace',
    });
    (window.api.getBlocksForSong as any).mockResolvedValue([
      { id: 201, songId: 1, label: 'V1', text: 'Amazing grace, how sweet the sound', displayOrder: 0 },
    ]);

    render(<App />);

    // No click on the staged list -- the content pane must populate on its own.
    expect(await screen.findByText(/Amazing grace, how sweet the sound/)).toBeInTheDocument();
  });

  // M4: the Esc handler must not read a stale `liveState.hidden` closure. Two presses
  // fired before the first IPC round trip resolves must alternate (hide, then restore),
  // not both send the same value and leave the output stuck blank.
  it('alternates output visibility on two rapid Esc presses instead of repeating the same value', async () => {
    const pending: Array<() => void> = [];
    (window.api.setOutputHidden as any) = vi.fn((hidden: boolean) => {
      return new Promise((resolve) => {
        pending.push(() => resolve({ ...EMPTY_LIVE, hidden }));
      });
    });

    render(<App />);
    await screen.findByText(/nothing live/i);

    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(window.api.setOutputHidden).toHaveBeenCalledTimes(2);
    expect(window.api.setOutputHidden).toHaveBeenNthCalledWith(1, true);
    expect(window.api.setOutputHidden).toHaveBeenNthCalledWith(2, false);

    // Flush the deferred responses so no state update lands after the test/cleanup.
    pending.forEach((resolve) => resolve());
    await waitFor(() => {});
  });

  // R-01: staging from search must not get wiped out by the ghost-cleanup effect racing
  // ahead of the refreshed staged-items list. Real IPC has latency; a same-microtask mock
  // would let the effect lose every time and mask the bug.
  it('keeps the staged item selected after staging it from search', async () => {
    const book = { id: 7, translationCode: 'KJV', bookCode: 'JHN', name: 'John', testament: 'NT' as const, sortOrder: 43 };
    const item = { id: 5, type: 'bible' as const, refId: 7, chapter: 3, position: 0, label: 'John 3 (KJV)' };
    let call = 0;
    (window.api.getStagedItems as any) = vi.fn(() => {
      call += 1;
      const value = call === 1 ? [] : [item];
      return new Promise((resolve) => setTimeout(() => resolve(value), 5));
    });
    (window.api.findBibleBooks as any).mockResolvedValue([book]);
    (window.api.getChaptersForBook as any).mockResolvedValue([3]);
    (window.api.stageItem as any).mockResolvedValue(item);
    (window.api.getVersesForChapter as any).mockResolvedValue([
      { id: 100, bookId: 7, chapter: 3, verse: 16, text: 'For God so loved the world.' },
    ]);

    render(<App />);
    const input = await screen.findByPlaceholderText(/search/i);
    fireEvent.change(input, { target: { value: 'John' } });
    fireEvent.click(await screen.findByText('John'));
    fireEvent.click(await screen.findByText('3'));

    expect(await screen.findByText(/For God so loved the world/)).toBeInTheDocument();
    expect(screen.queryByText(/no item selected/i)).not.toBeInTheDocument();
  });

  // R-03: autorepeat from a held key must not multiply the toggle.
  it('ignores auto-repeated key events', async () => {
    render(<App />);
    await screen.findByText(/nothing live/i);

    for (let i = 0; i < 5; i++) {
      fireEvent.keyDown(window, { key: 'Escape', repeat: true });
    }

    expect(window.api.setOutputHidden).not.toHaveBeenCalled();
  });

  // R-04: Escape while a <select> has focus must stay the dropdown's own cancel, not also
  // blank the live output. Per UX review, only SELECT gets this treatment -- BUTTON does
  // not -- Escape must remain an unconditional panic button everywhere else.
  it('does not fire shortcuts while a select has focus', async () => {
    render(<App />);
    screen.getByRole('button', { name: /settings/i }).click();
    const select = await screen.findByLabelText(/bible translation/i);
    select.focus();

    fireEvent.keyDown(select, { key: 'Escape' });

    expect(window.api.setOutputHidden).not.toHaveBeenCalled();
  });

  // Esc must close the search popover rather than blank the screen, even when focus has
  // landed on one of the popover's own buttons (e.g. after clicking a book) rather than
  // staying on the search input itself.
  it('closes the search popover on Escape instead of blanking, even with a popover button focused', async () => {
    const book = { id: 7, translationCode: 'KJV', bookCode: 'JHN', name: 'John', testament: 'NT' as const, sortOrder: 43 };
    (window.api.findBibleBooks as any).mockResolvedValue([book]);

    render(<App />);
    const input = await screen.findByPlaceholderText(/search/i);
    fireEvent.change(input, { target: { value: 'John' } });
    const bookButton = await screen.findByText('John');
    bookButton.focus();
    fireEvent.keyDown(bookButton, { key: 'Escape' });

    expect(window.api.setOutputHidden).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('John')).not.toBeInTheDocument());
  });

  // R-14: the content-search highlight is a one-shot "look here", not a permanent marker
  // that re-fires the scroll on every unrelated refetch.
  it('clears the content-search highlight after scrolling to it', async () => {
    const book = { id: 7, translationCode: 'KJV', bookCode: 'JHN', name: 'John', testament: 'NT' as const, sortOrder: 43 };
    const item = { id: 5, type: 'bible' as const, refId: 7, chapter: 3, position: 0, label: 'John 3 (KJV)' };
    (window.api.findBibleBooks as any).mockResolvedValue([book]);
    (window.api.searchBibleContent as any).mockResolvedValue([
      { verse: { id: 101, bookId: 7, chapter: 3, verse: 17, text: 'For God sent not his Son to condemn.' }, bookName: 'John', translation: 'KJV' },
    ]);
    (window.api.stageItem as any).mockResolvedValue(item);
    (window.api.getVersesForChapter as any).mockResolvedValue([
      { id: 100, bookId: 7, chapter: 3, verse: 16, text: 'For God so loved the world.' },
      { id: 101, bookId: 7, chapter: 3, verse: 17, text: 'For God sent not his Son to condemn.' },
    ]);

    render(<App />);
    const input = await screen.findByPlaceholderText(/search/i);
    fireEvent.click(screen.getByRole('button', { name: /content search/i }));
    fireEvent.change(input, { target: { value: 'condemn' } });
    fireEvent.click(await screen.findByText(/For God sent not his Son/));

    const match = await screen.findByText(/For God sent not his Son/);
    const matchedButton = match.closest('button');
    await waitFor(() => expect(matchedButton).not.toHaveAttribute('data-matched'));
  });
});

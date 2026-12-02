import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useLanguage } from '../../src/i18n';
import { Button } from '../../src/ui/components/Button';
import { ParentGate } from '../../src/ui/components/ParentGate';
import { Stars } from '../../src/ui/components/Stars';
import { ErrorBoundary } from '../../src/ui/ErrorBoundary';
import { EmptyState } from '../../src/ui/states/EmptyState';
import { ErrorState } from '../../src/ui/states/ErrorState';
import { LoadingState } from '../../src/ui/states/LoadingState';

beforeEach(() => {
  useLanguage.setState({ language: 'en-IN' });
});

describe('Button', () => {
  test('is a button with its label, and calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Start" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('does nothing when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Start" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('ParentGate', () => {
  test('a right answer opens the gate', async () => {
    const onPass = jest.fn();
    await render(<ParentGate onPass={onPass} onCancel={jest.fn()} numbers={[12, 13]} />);
    await fireEvent.press(screen.getByRole('button', { name: '25' }));
    expect(onPass).toHaveBeenCalledTimes(1);
  });

  test('a wrong answer keeps it closed and says so', async () => {
    const onPass = jest.fn();
    await render(<ParentGate onPass={onPass} onCancel={jest.fn()} numbers={[12, 13]} />);
    await fireEvent.press(screen.getByRole('button', { name: '28' }));
    expect(onPass).not.toHaveBeenCalled();
    expect(screen.getByText('Not quite. Please try again.')).toBeTruthy();
  });

  test('Back cancels', async () => {
    const onCancel = jest.fn();
    await render(<ParentGate onPass={jest.fn()} onCancel={onCancel} numbers={[12, 13]} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('Stars', () => {
  test('describes how many stars are earned', async () => {
    await render(<Stars count={2} />);
    expect(screen.getByLabelText('2 of 3 stars')).toBeTruthy();
  });
});

describe('state screens', () => {
  test('LoadingState shows its label', async () => {
    await render(<LoadingState label="Loading" />);
    expect(screen.getByText('Loading')).toBeTruthy();
  });

  test('EmptyState shows its message and runs its action', async () => {
    const onAction = jest.fn();
    await render(
      <EmptyState title="Nothing yet" message="Come back soon" actionLabel="Go" onAction={onAction} />,
    );
    expect(screen.getByText('Come back soon')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Go' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test('ErrorState defaults to a calm message and a retry button', async () => {
    const onAction = jest.fn();
    await render(<ErrorState onAction={onAction} />);
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('ErrorBoundary', () => {
  let shouldThrow = true;
  function Fragile() {
    if (shouldThrow) throw new Error('boom');
    return <Text>All good</Text>;
  }

  beforeEach(() => {
    shouldThrow = true;
    // React prints the caught error; keep the test output clean.
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test('shows the error screen instead of crashing, and recovers on retry', async () => {
    await render(
      <ErrorBoundary>
        <Fragile />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    shouldThrow = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('All good')).toBeTruthy();
  });
});

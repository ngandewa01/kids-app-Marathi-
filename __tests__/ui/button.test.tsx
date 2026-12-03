import { render, screen } from '@testing-library/react-native';
import { Button } from '../../src/ui/components/Button';

describe('Button', () => {
  it('gives its label the full width of the button, not a width measured from the text', async () => {
    await render(<Button label="पुन्हा खेळा" onPress={jest.fn()} />);
    const style = Object.assign(
      {},
      ...[screen.getByText('पुन्हा खेळा').props.style].flat(Infinity).filter(Boolean),
    );
    expect(style.alignSelf).toBe('stretch');
    expect(style.textAlign).toBe('center');
  });
});

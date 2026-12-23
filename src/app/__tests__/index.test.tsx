import { render, screen } from '@testing-library/react-native';

import Index from '../index';

jest.mock('@/lib/config', () => ({
  config: { firebaseProjectId: 'demo-project' },
}));

describe('placeholder screen', () => {
  it('shows the Colicare wordmark with Nunito and token colors', async () => {
    await render(<Index />);
    expect(screen.getByText('Colicare')).toHaveStyle({
      fontFamily: 'Nunito_900Black',
      color: '#2A2524',
    });
    expect(screen.getByTestId('placeholder')).toHaveStyle({ backgroundColor: '#F6F4F0' });
  });

  it('shows the loaded Firebase project so a missing .env is caught on launch', async () => {
    await render(<Index />);
    expect(screen.getByText('Firebase project: demo-project')).toBeTruthy();
  });
});

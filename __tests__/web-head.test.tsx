import { Text } from 'react-native';

import { WebHead } from '../src/components/WebHead';

jest.mock('expo-router/head', () => ({ __esModule: true, default: () => null }));

describe('WebHead', () => {
  it('in der App (iPhone) wird kein Head ausgegeben', () => {
    expect(WebHead({ children: <Text>Titel</Text> })).toBeNull();
  });
});

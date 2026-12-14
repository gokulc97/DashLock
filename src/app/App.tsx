import React from 'react';
import {StatusBar} from 'react-native';
import {RootNavigator} from './navigation/RootNavigator';
import {AppProviders} from './providers/AppProviders';

export const App: React.FC = () => {
  return (
    <AppProviders>
      <StatusBar hidden />
      <RootNavigator />
    </AppProviders>
  );
};

export default App;

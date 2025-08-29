import React from 'react';
import { Box } from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { WalletProvider } from './contexts/WalletContext';
import TopInfo from './components/TopInfo';
import SelectionArea from './components/SelectionArea';

const theme = createTheme({
  palette: {
    primary: {
      main: '#f5f5f5',
    },
    background: {
      default: '#f5f5f5',
    },
  },
});

function App() {

  return (
    <WalletProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box sx={{ flexGrow: 1, backgroundColor: '#f5f5f5', minHeight: '100vh' }}>
          <TopInfo />
          <SelectionArea />
        </Box>
      </ThemeProvider>
    </WalletProvider>
  );
}

export default App;

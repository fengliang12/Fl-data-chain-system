import React, { useState } from 'react';
import {
  Container,
  Box,
  Paper,
  Tab,
  Tabs,
} from '@mui/material';
import WayTransfer from './WayTransfer';
import SearchArea from './SearchArea';
import WayContract from './WayContract';
import WayUsdt from './WayUsdt';

const SelectionArea: React.FC = () => {
  const [selectedTab, setSelectedTab] = useState(0);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setSelectedTab(newValue);
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4 }}>
      {/* 存取方式选择区域 */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Tabs
          textColor="secondary"
          indicatorColor="secondary"
          value={selectedTab}
          onChange={handleTabChange}
          sx={{ mb: 2 }}
        >
          <Tab label="转账方式" />
          <Tab label="日志方式" />
          <Tab label="发送USDT的方式" />
        </Tabs>

        {/* 选项卡内容区域 */}
        <Box sx={{
          minHeight: 200,
          backgroundColor: '#f9f9f9',
          border: '1px solid #ddd',
          borderRadius: 1,
          overflow: 'hidden',
          p: 2
        }}>
          {selectedTab === 0 && (
            <>
              <WayTransfer></WayTransfer>
              <Box sx={{ mt: 10 }}>
                <SearchArea />
              </Box>
            </>
          )}
          {selectedTab === 1 && (
            <Box>
              <WayContract></WayContract>
            </Box>
          )}
          {selectedTab === 2 && (
            <Box>
              {/* 发送USDT的方式内容 */}
              <WayUsdt></WayUsdt>
            </Box>
          )}
        </Box>
      </Paper>
    </Container>
  );
};

export default SelectionArea;
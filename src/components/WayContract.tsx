import React, { useState } from 'react';
import {
  Container,
  Box,
  TextField,
  Button,
  Typography,
  Card,
  CardContent,
  Alert,
  CircularProgress,
  Paper,
} from '@mui/material';
import { Storage as StorageIcon } from '@mui/icons-material';
import { request, gql } from 'graphql-request';


const WayContract: React.FC = () => {
  const [subgraphUrl, setSubgraphUrl] = useState('https://api.studio.thegraph.com/query/119340/ffffqqqqllll/version/latest');
  const [logs, setLogs] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 开始查询
   * @returns 
   */
  const queryContractLogs = async () => {
    if (!subgraphUrl.trim()) {
      setError('请输入 Subgraph URL');
      return;
    }

    setLoading(true);
    setError(null);
    setLogs(null);

    try {
      // GraphQL 查询语句
      const query = gql`{
        counterIncrements(first: 5) {
          id
          newValue
          user
          timestamp
        }
        counters(first: 5) {
          id
          currentValue
          totalUpdates
          lastUpdated
        }
      }`

      const result = await request(subgraphUrl.trim(), query);

      if (result) {
        setLogs(result);
      } else {
        setError('未找到日志数据');
      }
    } catch (err: any) {
      console.error('查询合约日志时出错:', err);
      setError(`查询失败: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };


  return (
    <Container maxWidth="lg">
      {/* 标题和查询区域 */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center' }}>
          <StorageIcon sx={{ mr: 1 }} />
          使用 The Graph 读取合约日志
        </Typography>

        <Box sx={{
          border: '1px solid #ddd',
          borderRadius: 1,
          p: 3,
          backgroundColor: '#fafafa'
        }}>
          <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
            <TextField
              fullWidth
              label="Subgraph URL"
              placeholder="请输入 Subgraph URL"
              variant="outlined"
              size="small"
              value={subgraphUrl}
              onChange={(e) => setSubgraphUrl(e.target.value)}
            />
            <Button
              variant="contained"
              sx={{ minWidth: 150 }}
              onClick={queryContractLogs}
              disabled={loading}
            >
              {loading ? <CircularProgress size={20} /> : '查询'}
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}

          {!!logs && (
            <Card sx={{ mt: 3 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  合约日志
                </Typography>

                {/* JSON 结果展示 */}
                <Box sx={{ mt: 2, mb: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    原始查询结果 (JSON)
                  </Typography>
                  <Paper
                    sx={{
                      p: 2,
                      backgroundColor: '#f5f5f5',
                      maxHeight: 300,
                      overflow: 'auto',
                      border: '1px solid #ddd'
                    }}
                  >
                    <Typography
                      component="pre"
                      sx={{
                        fontFamily: 'monospace',
                        fontSize: '0.75rem',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all',
                        margin: 0
                      }}
                    >
                      {logs ? JSON.stringify({ logs }, null, 2) : '暂无数据'}
                    </Typography>
                  </Paper>
                </Box>

              </CardContent>
            </Card>
          )}
        </Box>
      </Box>
    </Container>
  );
};

export default WayContract;
import React, { useMemo, useState } from 'react';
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
} from '@mui/material';
import { Search as SearchIcon } from '@mui/icons-material';
import { ethers } from 'ethers';
import { useWalletContext } from '../contexts/WalletContext';

interface TransactionData {
  hash: string;
  blockNumber: number;
  from: string;
  to: string;
  value: string;
  gasUsed: string;
  gasPrice: string;
  data: string;
  timestamp: number;
}

const SearchArea: React.FC = () => {
  const { chainId, networks } = useWalletContext();
  const [searchValue, setSearchValue] = useState('0x1a7c29354a9806e6aade6f093004c02292e44d834ea7474090a50a440623adfe');
  const [transactionData, setTransactionData] = useState<TransactionData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDecodedData, setShowDecodedData] = useState(false);

  // 根据当前网络获取 RPC URL
  const getCurrentRpcUrl = () => {
    if (!chainId) {
      // 默认使用主网
      return networks.mainnet.rpcUrls[0];
    }

    // 根据 chainId 找到对应的网络配置
    const networkEntry = Object.entries(networks).find(([, config]) => config.chainId === chainId);

    if (networkEntry) {
      return networkEntry[1].rpcUrls[0];
    }

    // 如果找不到匹配的网络，默认使用主网
    return networks.mainnet.rpcUrls[0];
  };

  const searchTransaction = async () => {
    console.log('点击')
    if (!searchValue.trim()) {
      setError('请输入交易哈希');
      return;
    }

    setLoading(true);
    setError(null);
    setTransactionData(null);

    try {
      // 根据当前选择的网络连接到对应的 RPC 端点
      const rpcUrl = getCurrentRpcUrl();
      const provider = new ethers.JsonRpcProvider(rpcUrl);

      // 通过地址获取交易信息
      const tx = await provider.getTransaction(searchValue.trim());
      if (!tx) {
        setError('未找到该交易');
        return;
      }

      // 通过地址获取交易收据（gas费用, gas价格）
      const receipt = await provider.getTransactionReceipt(searchValue.trim());
      if (!receipt) {
        setError('未找到交易收据');
        return;
      }

      // 获取区块信息以获取时间戳
      const block = await provider.getBlock(tx.blockNumber!);

      const txData: TransactionData = {
        hash: tx.hash,
        blockNumber: tx.blockNumber || 0,
        from: tx.from,
        to: tx.to || '',
        value: ethers.formatEther(tx.value),
        gasUsed: receipt.gasUsed.toString(),
        gasPrice: ethers.formatUnits(tx.gasPrice || 0, 'gwei'),
        data: tx.data,
        timestamp: block?.timestamp || 0,
      };

      setTransactionData(txData);
    } catch (err: any) {
      console.error('搜索交易时出错:', err);
      setError(`搜索失败: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  /**
   * 格式化时间戳为本地时间字符串
   * @param timestamp 时间戳（秒）
   * @returns 格式化后的时间字符串
   */
  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString('zh-CN');
  };


  /**
   * 格式化数据
   * @param data 十六进制数据
   * @returns 格式化后的字符串
   */
  const formatData = useMemo(() => {
    let data = transactionData?.data || '';
    if (data === '0x') return '无数据';
    if (!showDecodedData) {
      // 显示原始十六进制数据
      return data;
    }

    // 尝试解析十六进制数据
    try {
      // 如果数据长度足够，尝试解析为UTF-8字符串
      if (data?.length > 0) {
        const bytes = ethers.getBytes(data);
        const text = ethers.toUtf8String(bytes);
        return text;
      }
    } catch (e) {
      // 如果解析失败，返回原始十六进制数据
      return data + ' (解码失败)';
    }
    return data;
  }, [showDecodedData, transactionData]);



  return (
    <Container maxWidth="lg">
      {/* 搜索区域 */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center' }}>
          <SearchIcon sx={{ mr: 1 }} />
          使用Ether.js读取链上数据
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
              placeholder="请输入交易哈希"
              variant="outlined"
              size="small"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
            />
            <Button
              variant="contained"
              sx={{ minWidth: 100 }}
              onClick={searchTransaction}
              disabled={loading}
            >
              {loading ? <CircularProgress size={20} /> : '搜索'}
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}

          {transactionData && (
            <Card sx={{ mt: 3 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  交易详情
                </Typography>

                <Box sx={{ display: 'grid', gap: 2 }}>
                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      交易哈希:
                    </Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                      {transactionData.hash}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      区块号:
                    </Typography>
                    <Typography variant="body2">
                      {transactionData.blockNumber}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      时间:
                    </Typography>
                    <Typography variant="body2">
                      {formatTimestamp(transactionData.timestamp)}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      发送方:
                    </Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                      {transactionData.from}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      接收方:
                    </Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                      {transactionData.to}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      转账金额 (ETH):
                    </Typography>
                    <Typography variant="body2">
                      {transactionData.value}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      Gas 使用量:
                    </Typography>
                    <Typography variant="body2">
                      {transactionData.gasUsed}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="subtitle2" color="text.secondary">
                      Gas 价格 (Gwei):
                    </Typography>
                    <Typography variant="body2">
                      {transactionData.gasPrice}
                    </Typography>
                  </Box>

                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="subtitle2" color="text.secondary">
                        交易数据:
                      </Typography>
                      {transactionData.data !== '0x' && (
                        <Button
                          size="small"
                          color='warning'
                          variant="outlined"
                          onClick={() => {
                            setShowDecodedData(!showDecodedData)

                          }}
                          sx={{ minWidth: 'auto', px: 2 }}
                        >
                          {showDecodedData ? '显示原始数据' : '显示解码数据'}
                        </Button>
                      )}
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{
                        wordBreak: 'break-all',
                        backgroundColor: '#f5f5f5',
                        p: 1,
                        borderRadius: 1,
                        fontFamily: 'monospace',
                        whiteSpace: 'pre-wrap'
                      }}
                    >
                      {formatData}
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          )}
        </Box>
      </Box>
    </Container>
  );
};

export default SearchArea;
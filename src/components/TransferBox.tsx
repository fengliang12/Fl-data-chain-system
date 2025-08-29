import { Alert, Box, Button, Card, CardContent, CircularProgress, TextField, Typography } from '@mui/material';
import React, { useEffect, useState, useCallback } from 'react'
import { SwapVert as SwapIcon } from '@mui/icons-material';
import { ethers } from 'ethers';
import { useWalletContext } from '../contexts/WalletContext';
import {
  getQuote,
  executeSwapWithSwapRouter,
  getTokenBalance,
  SEPOLIA_TOKENS
} from '../utils/uniswap';



// ETH 到 USDC 兑换支持的代币
const ETH_TOKEN = { symbol: 'ETH', name: 'Ethereum', address: ethers.ZeroAddress, decimals: 18, icon: '⟠' };
const USDC_TOKEN = { symbol: 'USDC', name: 'USD Coin', address: SEPOLIA_TOKENS.USDC.address, decimals: 6, icon: '$' };

const TransferBox = () => {
  const walletState = useWalletContext();
  const [fromAmount, setFromAmount] = useState<string>('');
  const [toAmount, setToAmount] = useState<string>('');
  const [exchangeRate, setExchangeRate] = useState<number>(0);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [slippage, setSlippage] = useState<number>(15.0); // 增加滑点容忍度到15%以适应测试网环境

  const [balances, setBalances] = useState<{ [key: string]: string }>({});




  /**
   * 更新代币余额
   */
  const updateBalances = async () => {
    if (!walletState.provider || !walletState.address) return;

    const newBalances: { [key: string]: string } = {};

    try {
      // 获取 ETH 余额
      const ethBalance = await getTokenBalance(
        walletState.provider,
        ETH_TOKEN.address,
        walletState.address
      );
      newBalances[ETH_TOKEN.symbol] = ethBalance;

      // 获取 USDC 余额
      const usdcBalance = await getTokenBalance(
        walletState.provider,
        USDC_TOKEN.address,
        walletState.address
      );
      newBalances[USDC_TOKEN.symbol] = usdcBalance;
    } catch (error) {
      console.error('获取余额失败:', error);
      newBalances[ETH_TOKEN.symbol] = '0';
      newBalances[USDC_TOKEN.symbol] = '0';
    }

    setBalances(newBalances);
  };



  /**
   * 获取 ETH 到 USDC 汇率
   */
  const fetchExchangeRate = async () => {
    if (!walletState.provider || !fromAmount || parseFloat(fromAmount) <= 0) {
      setToAmount('');
      setExchangeRate(0);
      return;
    }

    setLoading(true);
    try {
      // ETH 到 USDC 兑换
      // 对于 ETH 到代币的兑换，SwapRouter 期望 tokenIn 为零地址（ETH）
      const tokenInAddress = ethers.ZeroAddress; // 使用零地址表示 ETH
      const tokenOutAddress = USDC_TOKEN.address;

      const amountIn = ethers.parseUnits(fromAmount, ETH_TOKEN.decimals);

      const quote = await getQuote(
        walletState.provider,
        SEPOLIA_TOKENS.WETH.address, // 报价查询使用 WETH 地址
        tokenOutAddress,
        fromAmount
      );

      if (quote) {
        setToAmount(quote);
        setExchangeRate(parseFloat(quote) / parseFloat(fromAmount));
      }
    } catch (error) {
      console.error('获取汇率失败:', error);
      setError('获取汇率失败，请稍后重试');
      setToAmount('');
      setExchangeRate(0);
    } finally {
      setLoading(false);
    }
  };

  /**
   * 处理输入金额变化
   * @param value  /
   */
  const handleFromAmountChange = useCallback((value: string) => {
    setFromAmount(value);
    setError(null);

    // 防抖处理，避免频繁调用
    const timeoutId = setTimeout(() => {
      if (value && parseFloat(value) > 0) {
        fetchExchangeRate();
      } else {
        setToAmount('');
        setExchangeRate(0);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walletState.provider]);


  /**
   * 执行 ETH 到 USDC 兑换
   */
  const handleSwap = async () => {
    if (!walletState.isConnected || !walletState.signer) {
      setError('请先连接钱包');
      return;
    }

    if (!fromAmount || !toAmount) {
      setError('请输入交换金额');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log('开始 ETH 到 USDC 兑换流程...');

      // 1. 准备交换参数
      const tokenInAddress = ethers.ZeroAddress; // ETH 到代币兑换使用零地址
      const tokenOutAddress = USDC_TOKEN.address;
      const amountIn = ethers.parseUnits(fromAmount, ETH_TOKEN.decimals);
      const amountOutMinimum = ethers.parseUnits(
        (parseFloat(toAmount) * (1 - slippage / 100)).toFixed(USDC_TOKEN.decimals),
        USDC_TOKEN.decimals
      );

      // 2. 执行交换（使用UniversalRouter，ETH 不需要授权）
      console.log('使用UniversalRouter进行ETH到USDC兑换...');
      const swapTx = await executeSwapWithSwapRouter(
        walletState.signer,
        tokenInAddress,
        tokenOutAddress,
        fromAmount,
        (parseFloat(toAmount) * (1 - slippage / 100)).toFixed(USDC_TOKEN.decimals),
        walletState.address! // 兑换到当前钱包
      );

      if (swapTx) {
        console.log('等待兑换确认...');
        // 等待交易确认
        const receipt = await swapTx.wait();
        console.log('兑换成功:', receipt);

        // 3. 更新余额
        await updateBalances();

        // 4. 重置表单
        setFromAmount('');
        setToAmount('');
        setExchangeRate(0);

        setError(null);
        console.log('ETH 到 USDC 兑换完成');
      }
    } catch (err: any) {
      console.error('兑换失败:', err);
      setError(`兑换失败: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };


  // 初始化钱包状态和余额
  useEffect(() => {
    if (walletState.isConnected) {
      updateBalances();
    }
  }, [walletState.isConnected, walletState.address]);

  // 当金额变化时获取汇率
  useEffect(() => {
    if (fromAmount && walletState.provider) {
      const timeoutId = setTimeout(() => {
        fetchExchangeRate();
      }, 500);
      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromAmount, walletState.provider]);



  return (
    <>
      <Card sx={{ maxWidth: 500, mx: 'auto', p: 3 }}>
        <CardContent>
          {/* ETH 输入 */}
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 1, color: 'text.secondary' }}>
              兑换
            </Typography>
            <Box sx={{
              border: '2px solid #f0f0f0',
              borderRadius: 2,
              p: 2,
              '&:hover': { borderColor: '#d0d0d0' }
            }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Typography sx={{ mr: 1, fontSize: '1.2rem' }}>{ETH_TOKEN.icon}</Typography>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                      {ETH_TOKEN.symbol}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {ETH_TOKEN.name}
                    </Typography>
                  </Box>
                </Box>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  余额: {balances[ETH_TOKEN.symbol] ? parseFloat(balances[ETH_TOKEN.symbol]).toFixed(4) : '0.00'}
                </Typography>
              </Box>
              <TextField
                fullWidth
                placeholder="0.0"
                value={fromAmount}
                onChange={(e) => handleFromAmountChange(e.target.value)}
                type="number"
                InputProps={{
                  sx: {
                    fontSize: '1.5rem',
                    fontWeight: 'bold',
                    '& input': { textAlign: 'right' }
                  }
                }}
                variant="standard"
              />
            </Box>
          </Box>

          {/* 交换图标 */}
          <Box sx={{ display: 'flex', justifyContent: 'center', my: 2 }}>
            <Box
              sx={{
                border: '2px solid #f0f0f0',
                backgroundColor: 'white',
                borderRadius: '50%',
                p: 1
              }}
            >
              <SwapIcon />
            </Box>
          </Box>

          {/* USDC 输出 */}
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle2" sx={{ mb: 1, color: 'text.secondary' }}>
              获得
            </Typography>
            <Box sx={{
              border: '2px solid #f0f0f0',
              borderRadius: 2,
              p: 2,
              backgroundColor: '#fafafa'
            }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Typography sx={{ mr: 1, fontSize: '1.2rem' }}>{USDC_TOKEN.icon}</Typography>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                      {USDC_TOKEN.symbol}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {USDC_TOKEN.name}
                    </Typography>
                  </Box>
                </Box>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  余额: {balances[USDC_TOKEN.symbol] ? parseFloat(balances[USDC_TOKEN.symbol]).toFixed(4) : '0.00'}
                </Typography>
              </Box>
              <TextField
                fullWidth
                placeholder="0.0"
                value={toAmount}
                InputProps={{
                  readOnly: true,
                  sx: {
                    fontSize: '1.5rem',
                    fontWeight: 'bold',
                    '& input': { textAlign: 'right' }
                  }
                }}
                variant="standard"
              />
            </Box>
          </Box>



          {/* 汇率信息 */}
          {exchangeRate > 0 && (
            <Box sx={{ mb: 3, p: 2, backgroundColor: '#f8f9fa', borderRadius: 1 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                汇率: 1 {ETH_TOKEN.symbol} = {exchangeRate.toFixed(6)} {USDC_TOKEN.symbol}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                滑点容忍度: {slippage}%
              </Typography>
            </Box>
          )}

          {/* 错误提示 */}
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {/* 交换按钮 */}
          <Button
            fullWidth
            variant="contained"
            size="large"
            onClick={handleSwap}
            disabled={
              loading ||
              !walletState.isConnected ||
              !fromAmount ||
              !toAmount
            }
            sx={{
              py: 2,
              fontSize: '1.1rem',
              fontWeight: 'bold',
              borderRadius: 2
            }}
          >
            {loading ? (
              <>
                <CircularProgress size={20} color="inherit" sx={{ mr: 1 }} />
                兑换中...
              </>
            ) : !walletState.isConnected ? (
              '请先连接钱包'
            ) : (
              `兑换 ${ETH_TOKEN.symbol} → ${USDC_TOKEN.symbol}`
            )}
          </Button>

          {/* 使用说明 */}
          {walletState.isConnected && (
            <Box sx={{ mt: 3, textAlign: 'center' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                💡 提示: 兑换完成后，{USDC_TOKEN.symbol} 将存入您的钱包
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>
    </>

  )
}

export default TransferBox
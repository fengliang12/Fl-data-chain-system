import { Box, Button, TextField, Alert, CircularProgress, Typography, Card, CardContent, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material'
import React, { useState, useCallback } from 'react'
import { ethers } from 'ethers'
import { useWalletContext } from '../contexts/WalletContext'
import TransferBox from './TransferBox'


interface TransferForm {
  toAddress: string
  amount: string
  hexData: string
}

const WayUsdt = () => {
  const {
    isConnected,
    address,
    balance,
    signer
  } = useWalletContext()

  /**
   * 表单信息
   */
  const [form, setForm] = useState<TransferForm>({
    toAddress: '',
    amount: '',
    hexData: ''
  })

  const [isTransferring, setIsTransferring] = useState(false)
  const [transferError, setTransferError] = useState<string | null>(null)
  const [transferSuccess, setTransferSuccess] = useState<string | null>(null)
  const [formErrors, setFormErrors] = useState<Partial<TransferForm>>({})
  const [showUsdtDialog, setShowUsdtDialog] = useState(false)
  const [usdtForm, setUsdtForm] = useState<TransferForm>({
    toAddress: '',
    amount: '100', // 默认金额
    hexData: ''
  })

  /**
   * 处理 USDT 转账确认
   */
  const handleUsdtTransfer = useCallback(async () => {
    // 验证 USDT 表单
    if (!usdtForm.toAddress.trim() || !ethers.isAddress(usdtForm.toAddress)) {
      setTransferError('请输入有效的转账地址')
      return
    }
    if (!usdtForm.amount.trim() || parseFloat(usdtForm.amount) <= 0) {
      setTransferError('请输入有效的转账金额')
      return
    }

    setIsTransferring(true)
    setTransferError(null)
    setTransferSuccess(null)

    try {
      // 这里应该调用 USDT 合约进行转账
      console.log('USDT 转账参数:', usdtForm)

      // 模拟转账过程
      await new Promise(resolve => setTimeout(resolve, 2000))

      setTransferSuccess(`成功转账 ${usdtForm.amount} USDT 到 ${usdtForm.toAddress}`)
      setShowUsdtDialog(false)

      // 重置表单
      setUsdtForm({
        toAddress: '',
        amount: '100',
        hexData: ''
      })
    } catch (error: any) {
      setTransferError(`USDT 转账失败: ${error.message}`)
    } finally {
      setIsTransferring(false)
    }
  }, [usdtForm])

  /**
   * 表单验证
   */
  const validateForm = useCallback((): boolean => {
    const errors: Partial<TransferForm> = {}

    // 验证地址
    if (!form.toAddress.trim()) {
      errors.toAddress = '转账地址不能为空'
    } else if (!ethers.isAddress(form.toAddress)) {
      errors.toAddress = '请输入有效的以太坊地址'
    }

    // 验证金额
    if (!form.amount.trim()) {
      errors.amount = '转账金额不能为空'
    } else {
      const amount = parseFloat(form.amount)
      if (isNaN(amount) || amount <= 0) {
        errors.amount = '请输入有效的转账金额'
      } else if (balance && amount > parseFloat(balance)) {
        errors.amount = '余额不足'
      }
    }

    // 验证十六进制数据（可选）
    if (form.hexData.trim()) {
      const hexPattern = /^0x[0-9a-fA-F]*$/
      if (!hexPattern.test(form.hexData)) {
        errors.hexData = '请输入有效的十六进制数据（以0x开头）'
      }
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }, [form, balance])

  /**
   * 处理表单输入
   */
  const handleInputChange = useCallback((field: keyof TransferForm) => (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setForm(prev => ({
      ...prev,
      [field]: event.target.value
    }))

    // 清除对应字段的错误
    if (formErrors[field]) {
      setFormErrors(prev => ({
        ...prev,
        [field]: undefined
      }))
    }

    // 清除转账相关的消息
    setTransferError(null)
    setTransferSuccess(null)
  }, [formErrors])

  /**
   * 执行转账
   */
  const handleTransfer = useCallback(async () => {
    if (!validateForm() || !signer) return

    setIsTransferring(true)
    setTransferError(null)
    setTransferSuccess(null)

    try {
      const transaction: any = {
        to: form.toAddress,
        value: ethers.parseEther(form.amount)
      }

      // 如果有十六进制数据，添加到交易中
      if (form.hexData.trim()) {
        transaction.data = form.hexData
      }

      // 发送交易 并等待确认
      const tx = await signer.sendTransaction(transaction)

      setTransferSuccess(`交易已发送！交易哈希: ${tx.hash}`)

      // 等待交易确认
      const receipt = await tx.wait()

      if (receipt?.status === 1) {
        setTransferSuccess(`交易成功确认！交易哈希: ${tx.hash}`)
        // 清空表单
        setForm({
          toAddress: '',
          amount: '',
          hexData: ''
        })
      } else {
        setTransferError('交易失败，请重试')
      }

    } catch (error: any) {
      console.error('Transfer error:', error)

      if (error.code === 4001) {
        setTransferError('用户取消了交易')
      } else if (error.code === 'INSUFFICIENT_FUNDS') {
        setTransferError('余额不足')
      } else if (error.message?.includes('gas')) {
        setTransferError('Gas 费用不足或估算失败')
      } else {
        setTransferError(error.message || '转账失败，请重试')
      }
    } finally {
      setIsTransferring(false)
    }
  }, [form, signer, validateForm])

  return (
    <Box className="overflow-hidden">
      {/* 钱包信息显示 */}
      {!isConnected ? (<Alert severity="warning" sx={{ my: 2 }}>
        请先在右上角连接钱包后再进行转账操作
      </Alert>) : (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              钱包信息
            </Typography>
            <Typography variant="body2">
              地址: {address}
            </Typography>
            <Typography variant="body2">
              余额: {balance} ETH
            </Typography>
          </CardContent>
        </Card>
      )}


      {/* 转账表单 */}
      <Box>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField
            color="secondary"
            fullWidth
            label="用户转账地址"
            value={form.toAddress}
            onChange={handleInputChange('toAddress')}
            error={!!formErrors.toAddress}
            helperText={formErrors.toAddress || "请输入有效的以太坊地址"}
            disabled={isTransferring}
          />
        </Box>

        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField
            color="secondary"
            type="number"
            fullWidth
            label="用户转账金额 (ETH)"
            value={form.amount}
            onChange={handleInputChange('amount')}
            error={!!formErrors.amount}
            helperText={formErrors.amount || "请输入转账金额"}
            disabled={isTransferring}
            inputProps={{ step: "0.000001", min: "0" }}
          />
        </Box>

        {/* USDT 转账询问按钮 */}
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
          <Button
            variant="outlined"
            color="warning"
            onClick={() => setShowUsdtDialog(true)}
            sx={{ px: 4, py: 1 }}
          >
            💰 是否通过 币 转账？
          </Button>
        </Box>


        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField
            color="secondary"
            fullWidth
            label="十六进制数据（可选）"
            value={form.hexData}
            onChange={handleInputChange('hexData')}
            error={!!formErrors.hexData}
            helperText={formErrors.hexData || "请输入十六进制数据（以0x开头），可选"}
            multiline
            rows={4}
            disabled={isTransferring}
            placeholder="0x..."
          />
        </Box>

        {/* 错误和成功消息 */}
        {transferError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {transferError}
          </Alert>
        )}

        {transferSuccess && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {transferSuccess}
          </Alert>
        )}

        <Button
          variant="contained"
          className="float-right"
          color="success"
          onClick={handleTransfer}
          disabled={!isConnected || isTransferring}
          startIcon={isTransferring ? <CircularProgress size={20} /> : null}
        >
          {isTransferring ? '转账中...' : '确认转账'}
        </Button>

      </Box>

      {/* USDT 转账弹窗 */}
      <Dialog
        open={showUsdtDialog}
        onClose={() => setShowUsdtDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Typography sx={{ display: 'flex', alignItems: 'center' }}>
            💰 其他代币转账
          </Typography>
        </DialogTitle>
        <DialogContent>
          <TransferBox></TransferBox>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => setShowUsdtDialog(false)}
            disabled={isTransferring}
          >
            取消
          </Button>
          <Button
            variant="contained"
            onClick={handleUsdtTransfer}
            disabled={isTransferring}
            startIcon={isTransferring ? <CircularProgress size={20} /> : null}
          >
            {isTransferring ? '转账中...' : '确认 USDT 转账'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default React.memo(WayUsdt)
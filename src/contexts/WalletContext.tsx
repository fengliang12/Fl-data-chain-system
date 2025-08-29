import React, { createContext, useContext, ReactNode } from 'react'
import { useWallet, NETWORKS, WalletState } from '../hooks'

interface WalletContextType extends WalletState {
  isConnecting: boolean
  error: string | null
  connectWallet: () => Promise<void>
  disconnectWallet: () => void
  switchNetwork: (networkKey: keyof typeof NETWORKS) => Promise<void>
  networks: typeof NETWORKS
}

const WalletContext = createContext<WalletContextType | undefined>(undefined)

interface WalletProviderProps {
  children: ReactNode
}

export const WalletProvider: React.FC<WalletProviderProps> = ({ children }) => {
  const walletData = useWallet()
  const value: WalletContextType = {
    ...walletData,
    networks: NETWORKS,
  }

  return (
    <WalletContext.Provider value={value}>
      {children}
    </WalletContext.Provider>
  )
}

export const useWalletContext = (): WalletContextType => {
  const context = useContext(WalletContext)
  if (context === undefined) {
    throw new Error('useWalletContext must be used within a WalletProvider')
  }
  return context
}

export default WalletContext
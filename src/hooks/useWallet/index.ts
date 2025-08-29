import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import { NETWORKS } from "./config";
import type { WalletState } from "./index.d";
export { NETWORKS } from "./config";
export * from "./index.d";

export const useWallet = () => {
  const [walletState, setWalletState] = useState<WalletState>({
    isConnected: false,
    address: null,
    balance: null,
    chainId: null,
    networkName: null,
    provider: null,
    signer: null,
  });

  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 获取网络名称
   */
  const getNetworkName = (chainId: string): string => {
    const networks = Object.entries(NETWORKS);
    const network = networks.find(([, config]) => config.chainId === chainId);
    return network ? network[1].chainName : "Unknown Network";
  };

  /**
   * 重试函数
   * @param fn
   * @param retries
   * @param delay
   * @returns
   */
  const retryWithDelay = async <T>(
    fn: () => Promise<T>,
    retries: number = 3,
    delay: number = 1000
  ): Promise<T> => {
    for (let i = 0; i < retries; i++) {
      try {
        return await fn();
      } catch (error: any) {
        if (i === retries - 1) throw error;
        // 如果是断路器错误或网络错误，等待后重试
        if (
          error?.code === -32603 ||
          error?.message?.includes("circuit breaker")
        ) {
          console.log(`Retry ${i + 1}/${retries} after ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay * (i + 1)));
        } else {
          throw error; // 其他错误直接抛出
        }
      }
    }
    throw new Error("Max retries exceeded");
  };

  /**
   * 更新钱包状态
   * @param provider
   */
  const updateWalletState = useCallback(
    async (provider: ethers.BrowserProvider) => {
      try {
        // 使用重试机制获取签名者
        const signer = await retryWithDelay(async () => {
          return await provider.getSigner();
        });

        // 使用重试机制获取钱包地址
        const address = await retryWithDelay(async () => {
          return await signer.getAddress();
        });

        // 使用重试机制查询账户余额
        const balance = await retryWithDelay(async () => {
          return await provider.getBalance(address);
        });

        // 使用重试机制获取当前网络信息
        const network = await retryWithDelay(async () => {
          return await provider.getNetwork();
        });

        const chainId = `0x${network.chainId.toString(16)}`;

        setWalletState({
          isConnected: true,
          address,
          balance: ethers.formatEther(balance),
          chainId,
          networkName: getNetworkName(chainId),
          provider,
          signer,
        });
        setError(null);
      } catch (err: any) {
        console.error("Error updating wallet state:", err);
        // 更详细的错误处理
        if (
          err?.code === "NETWORK_ERROR" ||
          err?.message?.includes("network changed")
        ) {
          // 网络切换错误，这是正常现象，不需要显示错误
          console.log("Network change detected, will reconnect automatically");
          return;
        } else if (err?.code === -32603) {
          setError("网络连接问题，请稍后重试");
        } else if (err?.message?.includes("circuit breaker")) {
          setError("网络请求过于频繁，请稍后重试");
        } else if (err?.code === 4001) {
          setError("用户拒绝了连接请求");
        } else {
          setError("钱包连接失败，请检查网络连接");
        }
      }
    },
    []
  );

  /**
   * 连接钱包
   */
  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      setError("请安装 MetaMask 或其他 Web3 钱包");
      return;
    }

    setIsConnecting(true);
    setError(null);

    try {
      // 使用重试机制请求用户授权连接钱包
      await retryWithDelay(
        async () => {
          return await window.ethereum.request({
            method: "eth_requestAccounts",
          });
        },
        2,
        500
      ); // 减少重试次数，因为这是用户交互

      const provider = new ethers.BrowserProvider(window.ethereum);

      await updateWalletState(provider);
    } catch (err: any) {
      console.error("Error connecting wallet:", err);

      // 统一的错误处理
      if (err.code === 4001) {
        setError("用户拒绝了连接请求");
      } else if (err?.code === -32603) {
        setError("网络连接问题，请稍后重试");
      } else if (err?.message?.includes("circuit breaker")) {
        setError("网络请求过于频繁，请稍后重试");
      } else {
        setError("钱包连接失败，请检查网络连接或重新尝试");
      }
    } finally {
      setIsConnecting(false);
    }
  }, [updateWalletState]);

  /**
   * 断开钱包连接
   */
  const disconnectWallet = useCallback(() => {
    // 只是重置了状态，并没有物理的断开连接
    setWalletState({
      isConnected: false,
      address: null,
      balance: null,
      chainId: null,
      networkName: null,
      provider: null,
      signer: null,
    });
    setError(null);
  }, []);

  /**
   * 切换网络
   */
  const switchNetwork = useCallback(
    async (networkKey: keyof typeof NETWORKS) => {
      if (!window.ethereum) {
        setError("请安装 MetaMask 或其他 Web3 钱包");
        return;
      }

      const network = NETWORKS[networkKey];
      setError(null); // 清除之前的错误

      try {
        // 尝试切换到指定网络
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: network.chainId }],
        });
      } catch (switchError: any) {
        // 如果网络不存在，尝试添加网络
        if (switchError.code === 4902) {
          try {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [network],
            });
          } catch (addError: any) {
            console.error("Error adding network:", addError);
            if (addError.code === 4001) {
              setError("用户拒绝了添加网络的请求");
            } else {
              setError("添加网络失败，请手动添加");
            }
          }
        } else if (switchError.code === 4001) {
          setError("用户拒绝了切换网络的请求");
        } else {
          console.error("Error switching network:", switchError);
          setError("网络切换失败，请重试");
        }
      }
    },
    []
  );

  /**
   * 监听账户和网络变化
   */
  useEffect(() => {
    if (!window.ethereum) return;

    // 监听账户变化
    const handleAccountsChanged = async (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else if (walletState.provider) {
        await updateWalletState(walletState.provider);
      }
    };
    window.ethereum.on("accountsChanged", handleAccountsChanged);

    // 监听网络变化
    const handleChainChanged = async () => {
      try {
        // 网络切换后需要重新创建 provider
        const newProvider = new ethers.BrowserProvider(window.ethereum);
        await updateWalletState(newProvider);
      } catch (err) {
        console.error("Error handling chain change:", err);
        // 网络切换错误时，重置连接状态
        setError("网络切换失败，请重新连接钱包");
      }
    };
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum?.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum?.removeListener("chainChanged", handleChainChanged);
    };
  }, [walletState.provider, updateWalletState, disconnectWallet]);

  /**
   * 检查是否已连接
   */
  useEffect(() => {
    const checkConnection = async () => {
      if (!window.ethereum) return;

      try {
        const accounts = await window.ethereum.request({
          method: "eth_accounts",
        });
        if (accounts.length > 0) {
          const provider = new ethers.BrowserProvider(window.ethereum);
          await updateWalletState(provider);
        }
      } catch (err) {
        console.error("Error checking connection:", err);
      }
    };

    checkConnection();
  }, [updateWalletState]);

  return {
    ...walletState,
    isConnecting,
    error,
    connectWallet,
    disconnectWallet,
    switchNetwork,
    networks: NETWORKS,
  };
};

import { ethers } from "ethers";
import { ERC20_ABI, QUOTER_ABI, SWAP_ROUTER_ABI, WETH_ABI } from "./abi";

// Sepolia 测试网配置
export const SEPOLIA_CHAIN_ID = 11155111;

// Sepolia 测试网上的代币地址
export const SEPOLIA_TOKENS = {
  WETH: {
    address: "0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14",
    decimals: 18,
    symbol: "WETH",
    name: "Wrapped Ether",
  },
  USDC: {
    address: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238", // Sepolia 测试网 USDC 地址
    decimals: 6,
    symbol: "USDC",
    name: "USD Coin",
  },
};

// Uniswap V3 合约地址 (Sepolia 测试网)
export const UNISWAP_CONTRACTS = {
  SWAP_ROUTER: "0xE592427A0AEce92De3Edee1F18E0157C05861564", // SwapRouter V1
  QUOTER: "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3", // Quoter V2 for Sepolia
};

/**
 * 获取代币报价
 * @param provider 以太坊提供程序
 * @param tokenIn 输入代币地址
 * @param tokenOut 输出代币地址
 * @param amountIn 输入金额
 * @returns 输出金额
 */
export async function getQuote(
  provider: ethers.Provider,
  tokenIn: string,
  tokenOut: string,
  amountIn: string
): Promise<string> {
  try {
    // 如果输入是ETH，使用WETH地址进行报价查询
    const actualTokenIn =
      tokenIn === ethers.ZeroAddress ? SEPOLIA_TOKENS.WETH.address : tokenIn;

    // 转换为 wei
    const amountInWei = ethers.parseUnits(amountIn, 18);

    const quoterContract = new ethers.Contract(
      UNISWAP_CONTRACTS.QUOTER,
      QUOTER_ABI,
      provider
    );

    // 尝试不同的fee tier，从最常用的开始
    let selectedFee = 3000;

    // 使用 Quoter V2 的参数格式
    const params = {
      tokenIn: actualTokenIn,
      tokenOut: tokenOut,
      amountIn: amountInWei,
      fee: selectedFee,
      sqrtPriceLimitX96: 0,
    };

    // 使用 callStatic 方法调用 Quoter V2 合约
    const [quotedAmountOut] =
      await quoterContract.quoteExactInputSingle.staticCall(params);

    return ethers.formatUnits(quotedAmountOut, 6); // USDC has 6 decimals
  } catch (error) {
    console.error("获取报价失败:", error);
    throw error;
  }
}

/**
 * 使用SwapRouter V1执行代币交换
 * @param signer 以太坊签名者
 * @param tokenIn 输入代币地址
 * @param tokenOut 输出代币地址
 * @param amountIn 输入金额
 * @param amountOutMinimum 输出金额最小值
 * @param recipient 接收地址
 * @returns
 */
export async function executeSwapWithSwapRouter(
  signer: ethers.Signer,
  tokenIn: string,
  tokenOut: string,
  amountIn: string,
  amountOutMinimum: string,
  recipient: string
): Promise<ethers.ContractTransactionResponse> {
  try {
    // 检测ETH输入
    const isETHInput = tokenIn === "ETH" || tokenIn === ethers.ZeroAddress;
    let actualTokenIn = tokenIn;

    if (isETHInput) {
      console.log("检测到ETH输入，将使用SwapRouter V1进行ETH到USDC交换...");
      actualTokenIn = SEPOLIA_TOKENS.WETH.address;
    }

    // 初始化 SwapRouter V1 合约
    const swapRouter = new ethers.Contract(
      UNISWAP_CONTRACTS.SWAP_ROUTER,
      SWAP_ROUTER_ABI,
      signer
    );

    // 转换金额为 wei
    const amountInWei = isETHInput
      ? ethers.parseEther(amountIn)
      : ethers.parseUnits(amountIn, 18);

    // 尝试不同的fee tier，从最常用的开始
    let selectedFee = 3000;

    // 获取预期输出金额并设置滑点保护
    const quoter = new ethers.Contract(
      UNISWAP_CONTRACTS.QUOTER,
      QUOTER_ABI,
      signer.provider!
    );

    const quoteParams = {
      tokenIn: actualTokenIn,
      tokenOut,
      amountIn: amountInWei,
      fee: selectedFee,
      sqrtPriceLimitX96: 0,
    };

    const quote = await quoter.quoteExactInputSingle.staticCall(quoteParams);
    console.log("预期输出:", ethers.formatUnits(quote.amountOut, 6), "USDC");

    // 设置15%的滑点保护（测试网环境）
    const slippageTolerance = 15; // 15%
    const amountOutMinWei =
      (quote.amountOut * BigInt(100 - slippageTolerance)) / BigInt(100);

    console.log("最小输出 (15%滑点):", {
      expected: ethers.formatUnits(quote.amountOut, 6),
      minimum: ethers.formatUnits(amountOutMinWei, 6),
      amountOutMinWei: amountOutMinWei.toString(),
    });

    // 构建SwapRouter V1的exactInputSingle参数
    const deadline = Math.floor(Date.now() / 1000) + 1200; // 20分钟后过期

    const swapParams = {
      tokenIn: actualTokenIn,
      tokenOut: tokenOut,
      fee: selectedFee,
      recipient: recipient,
      deadline: deadline,
      amountIn: amountInWei,
      amountOutMinimum: amountOutMinWei,
      sqrtPriceLimitX96: 0,
    };

    // 如果不是ETH输入，需要先授权代币
    if (!isETHInput) {
      console.log("授权代币给SwapRouter...");
      const tokenContract = new ethers.Contract(
        actualTokenIn,
        ["function approve(address spender, uint256 amount) returns (bool)"],
        signer
      );

      const approveTx = await tokenContract.approve(
        UNISWAP_CONTRACTS.SWAP_ROUTER,
        amountInWei
      );
      await approveTx.wait();
      console.log("代币授权成功");
    }

    // 设置交易选项
    const txOptions: any = {
      gasLimit: 300000, // SwapRouter V1需要的gas较少
    };

    // 如果是ETH输入，添加value字段
    if (isETHInput) {
      txOptions.value = amountInWei;
      console.log("发送ETH数量:", ethers.formatEther(amountInWei), "ETH");
    }

    // 调用SwapRouter V1的exactInputSingle方法
    // 注意：根据Uniswap V3文档，exactInputSingle只接受一个参数（交换参数结构体），
    // 交易选项（gasLimit, value等）作为overrides参数传递
    const transaction = await swapRouter.exactInputSingle(
      swapParams,
      txOptions
    );

    console.log("SwapRouter V1交易已发送，hash:", transaction.hash);

    // 等待交易确认
    const receipt = await transaction.wait();
    console.log("SwapRouter V1交换交易完成，状态:", receipt?.status);
    console.log("交易收据详情:", {
      transactionHash: receipt?.hash,
      blockNumber: receipt?.blockNumber,
      gasUsed: receipt?.gasUsed?.toString(),
      logs: receipt?.logs?.length || 0,
    });

    // 分析交易日志中的Transfer事件
    if (receipt?.logs) {
      console.log("分析交易日志中的Transfer事件...");
      const transferEvents = receipt.logs.filter((log: any) => {
        return (
          log.topics[0] ===
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
        );
      });

      console.log(`找到 ${transferEvents.length} 个Transfer事件:`);
      transferEvents.forEach((event: any, index: any) => {
        const from = "0x" + event.topics[1]?.slice(26);
        const to = "0x" + event.topics[2]?.slice(26);
        const value = event.data;
        console.log(`Transfer事件 ${index + 1}:`, {
          contract: event.address,
          from,
          to,
          value,
          isUSDC: event.address.toLowerCase() === tokenOut.toLowerCase(),
        });
      });

      // 检查是否有USDC转账到用户地址
      const usdcTransferToUser = transferEvents.find(
        (event: any) =>
          event.address.toLowerCase() === tokenOut.toLowerCase() &&
          ("0x" + event.topics[2]?.slice(26)).toLowerCase() ===
            recipient.toLowerCase()
      );

      if (usdcTransferToUser) {
        const transferAmount = ethers.formatUnits(usdcTransferToUser.data, 6);
        console.log("✅ 确认USDC已转账到用户地址:", {
          amount: transferAmount,
          recipient,
          contract: usdcTransferToUser.address,
        });
      } else {
        console.log("❌ 警告: 未找到USDC转账到用户地址的Transfer事件!");
        console.log("预期接收地址:", recipient);
        console.log("USDC合约地址:", tokenOut);
      }
    }

    if (receipt?.status !== 1) {
      throw new Error("SwapRouter V1交换交易失败，状态: " + receipt?.status);
    }

    return transaction;
  } catch (error) {
    console.error("SwapRouter V1执行交换失败:", error);
    throw error;
  }
}

/**
 * 获取代币余额
 * @param provider
 * @param tokenAddress
 * @param userAddress
 * @returns
 */
export async function getTokenBalance(
  provider: ethers.Provider,
  tokenAddress: string,
  userAddress: string
): Promise<string> {
  try {
    if (tokenAddress === ethers.ZeroAddress) {
      // ETH 余额
      const balance = await provider.getBalance(userAddress);
      return ethers.formatEther(balance);
    } else {
      // ERC20 代币余额
      const tokenContract = new ethers.Contract(
        tokenAddress,
        ERC20_ABI,
        provider
      );
      const balance = await tokenContract.balanceOf(userAddress);

      // 根据代币地址确定小数位数
      let decimals = 18; // 默认18位小数
      if (
        tokenAddress.toLowerCase() === SEPOLIA_TOKENS.USDC.address.toLowerCase()
      ) {
        decimals = 6; // USDC使用6位小数
      }

      return ethers.formatUnits(balance, decimals);
    }
  } catch (error) {
    console.error("获取余额失败:", error);
    return "0";
  }
}

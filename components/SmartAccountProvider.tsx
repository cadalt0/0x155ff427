"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useWallet } from './WalletProvider'
import { toMetaMaskSmartAccount, Implementation } from '@metamask/delegation-toolkit'
import { createPublicClient, http, getAddress } from 'viem'

interface SmartAccountState {
  address: string | null
  isDeployed: boolean
  isLoading: boolean
  error: string | null
}

interface SmartAccountContextType {
  smartAccount: SmartAccountState
  createSmartAccount: () => Promise<void>
  checkDeploymentStatus: () => Promise<void>
}

const SmartAccountContext = createContext<SmartAccountContextType | undefined>(undefined)

const MONAD_TESTNET = {
  id: 10143,
  name: 'Monad Testnet',
  network: 'monad-testnet',
  nativeCurrency: { name: 'Monad', symbol: 'MON', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'] },
  },
  blockExplorers: {
    default: { name: 'Monad Explorer', url: 'https://testnet.monadexplorer.com' }
  }
}

const NODE_RPC_URL = 'https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'

export function SmartAccountProvider({ children }: { children: ReactNode }) {
  const { wallet } = useWallet()
  const [smartAccount, setSmartAccount] = useState<SmartAccountState>({
    address: null,
    isDeployed: false,
    isLoading: false,
    error: null
  })

  useEffect(() => {
    if (wallet.isConnected && wallet.address) {
      calculateSmartAccountAddress()
    } else {
      setSmartAccount({
        address: null,
        isDeployed: false,
        isLoading: false,
        error: null
      })
    }
  }, [wallet.isConnected, wallet.address])

  const calculateSmartAccountAddress = async () => {
    if (!wallet.address) return

    setSmartAccount(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      const publicClient = createPublicClient({
        chain: MONAD_TESTNET,
        transport: http(NODE_RPC_URL),
      })
      
      const owner = getAddress(wallet.address as `0x${string}`)
      
      const account = {
        address: owner as `0x${string}`,
        signMessage: async () => { throw new Error('Not needed') },
        signTransaction: async () => { throw new Error('Not needed') },
        signTypedData: async () => { throw new Error('Not needed') }
      }

      const smartAccountInstance = await toMetaMaskSmartAccount({
        client: publicClient,
        implementation: Implementation.Hybrid,
        deployParams: [owner, [], [], []],
        deploySalt: '0x',
        signer: { account },
      })
      
      console.log('✅ Smart Account calculated:', smartAccountInstance.address)
      
      // Check deployment status using window.ethereum
      const isDeployed = await checkDeploymentStatusOnChain(smartAccountInstance.address)
      
      console.log(`🔍 Smart account deployment status: ${isDeployed ? 'Deployed' : 'Not Deployed'}`)
      
      setSmartAccount({
        address: smartAccountInstance.address,
        isDeployed,
        isLoading: false,
        error: null
      })
    } catch (error: any) {
      console.error('Error calculating smart account:', error)
      setSmartAccount({
        address: null,
        isLoading: false,
        error: error.message
      })
    }
  }

  const checkDeploymentStatusOnChain = async (address: string): Promise<boolean> => {
    if (typeof window.ethereum === 'undefined') {
      console.log('⚠️ window.ethereum not available')
      return false
    }

    try {
      console.log('🔍 Checking deployment for address:', address)
      const code = await window.ethereum.request({
        method: 'eth_getCode',
        params: [address, 'latest']
      })
      
      const isDeployed = code && code !== '0x'
      console.log('📝 Code result:', code ? `${code.substring(0, 10)}...` : 'empty')
      console.log('📝 Is Deployed:', isDeployed)
      
      return isDeployed
    } catch (error) {
      console.error('❌ Error checking deployment status:', error)
      return false
    }
  }

  const createSmartAccount = async () => {
    await calculateSmartAccountAddress()
  }

  const checkDeploymentStatus = async () => {
    if (!smartAccount.address) return
    
    const isDeployed = await checkDeploymentStatusOnChain(smartAccount.address)
    
    setSmartAccount(prev => ({
      ...prev,
      isDeployed
    }))
  }

  return (
    <SmartAccountContext.Provider value={{ smartAccount, createSmartAccount, checkDeploymentStatus }}>
      {children}
    </SmartAccountContext.Provider>
  )
}

export function useSmartAccount() {
  const context = useContext(SmartAccountContext)
  if (context === undefined) {
    throw new Error('useSmartAccount must be used within a SmartAccountProvider')
  }
  return context
}


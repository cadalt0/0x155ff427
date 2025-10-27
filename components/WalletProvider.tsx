"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'

declare global {
  interface Window {
    ethereum?: any
  }
}

interface WalletState {
  address: string | null
  chainId: string | null
  isConnected: boolean
  balance: string | null
}

interface WalletContextType {
  wallet: WalletState
  connect: () => Promise<void>
  disconnect: () => void
  refreshBalance: () => Promise<void>
}

const WalletContext = createContext<WalletContextType | undefined>(undefined)

const MONAD_TESTNET = {
  chainId: '0x2797', // Monad Testnet in hex (10143 decimal)
  chainName: 'Monad Testnet',
  rpcUrls: ['https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'],
  nativeCurrency: {
    name: 'Monad',
    symbol: 'MON',
    decimals: 18,
  },
  blockExplorerUrls: ['https://testnet.monadexplorer.com/']
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<WalletState>({
    address: null,
    chainId: null,
    isConnected: false,
    balance: null
  })

  useEffect(() => {
    checkConnection()
    
    if (typeof window.ethereum !== 'undefined') {
      window.ethereum.on('accountsChanged', handleAccountsChanged)
      window.ethereum.on('chainChanged', handleChainChanged)
      
      return () => {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged)
        window.ethereum.removeListener('chainChanged', handleChainChanged)
      }
    }
  }, [])

  const checkConnection = async () => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' })
        if (accounts.length > 0) {
          const chainId = await window.ethereum.request({ method: 'eth_chainId' })
          setWallet({
            address: accounts[0],
            chainId,
            isConnected: true,
            balance: null
          })
          await getBalance(accounts[0])
        }
      } catch (error) {
        console.error('Error checking connection:', error)
      }
    }
  }

  const handleAccountsChanged = (accounts: string[]) => {
    if (accounts.length === 0) {
      setWallet({
        address: null,
        chainId: null,
        isConnected: false,
        balance: null
      })
    } else {
      setWallet(prev => ({
        ...prev,
        address: accounts[0],
        isConnected: true
      }))
      getBalance(accounts[0])
    }
  }

  const handleChainChanged = (chainId: string) => {
    setWallet(prev => ({
      ...prev,
      chainId
    }))
  }

  const connect = async () => {
    console.log('🔵 WalletProvider.connect() called')
    console.log('🔵 window.ethereum:', typeof window.ethereum)
    
    if (typeof window.ethereum === 'undefined') {
      console.error('❌ MetaMask not installed')
      throw new Error('MetaMask is not installed')
    }

    try {
      console.log('🔵 Requesting accounts...')
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts' 
      })
      console.log('🔵 Accounts received:', accounts)

      if (accounts.length > 0) {
        console.log('🔵 Setting wallet state...')
        const chainId = await window.ethereum.request({ method: 'eth_chainId' })
        
        setWallet({
          address: accounts[0],
          chainId,
          isConnected: true,
          balance: null
        })

        await getBalance(accounts[0])
        console.log('✅ Wallet connected!')
      }
    } catch (error: any) {
      console.error('❌ Connect error:', error)
      throw new Error(error.message || 'Failed to connect wallet')
    }
  }

  const switchToMonadTestnet = async () => {
    try {
      // Try to switch to Monad Testnet
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: MONAD_TESTNET.chainId }],
      })
    } catch (switchError: any) {
      // If chain doesn't exist, user needs to add it manually
      if (switchError.code === 4902) {
        throw new Error('Monad Testnet not found. Please add it to MetaMask first. Chain ID: 10143')
      } else {
        throw new Error('Failed to switch to Monad Testnet')
      }
    }
  }

  const getBalance = async (address: string) => {
    try {
      const balance = await window.ethereum.request({
        method: 'eth_getBalance',
        params: [address, 'latest'],
      })
      
      const balanceInMON = (parseInt(balance, 16) / Math.pow(10, 18)).toFixed(4)
      setWallet(prev => ({ ...prev, balance: balanceInMON }))
    } catch (error) {
      console.error('Error fetching balance:', error)
    }
  }

  const refreshBalance = async () => {
    if (wallet.address) {
      await getBalance(wallet.address)
    }
  }

  const disconnect = () => {
    setWallet({
      address: null,
      chainId: null,
      isConnected: false,
      balance: null
    })
  }

  return (
    <WalletContext.Provider value={{ wallet, connect, disconnect, refreshBalance }}>
      {children}
    </WalletContext.Provider>
  )
}

export function useWallet() {
  const context = useContext(WalletContext)
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider')
  }
  return context
}


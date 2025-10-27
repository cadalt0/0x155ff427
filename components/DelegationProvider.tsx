'use client'

import React, { createContext, useContext, useState } from 'react'
import { createPublicClient, http } from 'viem'
import { toMetaMaskSmartAccount, createDelegation, Implementation } from '@metamask/delegation-toolkit'
import { useWallet } from './WalletProvider'
import { useSmartAccount } from './SmartAccountProvider'

const MONAD_TESTNET = {
  id: 10143,
  name: 'Monad Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Monad',
    symbol: 'MON',
  },
  rpcUrls: {
    default: { http: ['https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'] },
  },
  testnet: true,
}

const HARDCODED_DELEGATE_ADDRESS = '0xbe397e8ca911009e5d0513b89f3ff8ca02d24c29'
const HARDCODED_MANAGER_ADDRESS = '0x9dfCb84c22bF1a80852Cf310b3f6885242239471'
const NODE_RPC_URL = 'https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'

interface DelegationState {
  isLoading: boolean
  error: string | null
  currentDelegation: any | null
}

interface DelegationContextType {
  delegation: DelegationState
  createDelegation: (delegatorAddress: string, delegateAddress: string) => Promise<void>
  getCurrentDelegation: () => any | null
}

const DelegationContext = createContext<DelegationContextType | undefined>(undefined)

export function DelegationProvider({ children }: { children: React.ReactNode }) {
  const { wallet } = useWallet()
  const [delegation, setDelegation] = useState<DelegationState>({
    isLoading: false,
    error: null,
    currentDelegation: null,
  })

  const createDelegationForUser = async (delegatorAddress: string, delegateAddress: string) => {
    if (typeof window.ethereum === 'undefined') {
      throw new Error('MetaMask is not installed')
    }

    setDelegation(prev => ({ ...prev, isLoading: true, error: null }))

    try {
      // Assert correct network
      const currentChainId = await window.ethereum.request({ method: 'eth_chainId' })
      if (!(currentChainId === '0x2797' || parseInt(currentChainId, 16) === 10143)) {
        throw new Error(`Wrong network: ${currentChainId}. Please switch to Monad Testnet (10143).`)
      }

      // Get connected wallet address
      const accounts = await window.ethereum.request({ method: 'eth_accounts' })
      if (!accounts || accounts.length === 0) {
        throw new Error('No wallet connected')
      }
      const connectedWalletAddress = accounts[0]

      // Create public client
      const publicClient = createPublicClient({
        chain: MONAD_TESTNET,
        transport: http(NODE_RPC_URL),
      })

      // Create account object for connected wallet
      const connectedAccount = {
        address: connectedWalletAddress as `0x${string}`,
        type: 'local' as const,
        source: 'metaMask' as const,
        signMessage: async ({ message }: { message: string }) => {
          return await window.ethereum.request({
            method: 'personal_sign',
            params: [message, connectedWalletAddress]
          })
        },
        signTransaction: async (tx: any) => {
          return await window.ethereum.request({
            method: 'eth_sendTransaction',
            params: [tx]
          })
        },
        signTypedData: async ({ domain, types, primaryType, message }: any) => {
          // Convert BigInt values to strings for JSON serialization
          const serializeBigInt = (obj: any): any => {
            if (typeof obj === 'bigint') {
              return obj.toString()
            }
            if (Array.isArray(obj)) {
              return obj.map(serializeBigInt)
            }
            if (obj && typeof obj === 'object') {
              const result: any = {}
              for (const [key, value] of Object.entries(obj)) {
                result[key] = serializeBigInt(value)
              }
              return result
            }
            return obj
          }

          const serializedData = serializeBigInt({
            domain,
            types,
            primaryType,
            message
          })

          return await window.ethereum.request({
            method: 'eth_signTypedData_v4',
            params: [connectedWalletAddress, JSON.stringify(serializedData)]
          })
        }
      }

      // Create delegator smart account
      const delegator = await toMetaMaskSmartAccount({
        client: publicClient,
        implementation: Implementation.Hybrid,
        deployParams: [connectedWalletAddress as `0x${string}`, [], [], []],
        deploySalt: '0x',
        signer: { account: connectedAccount },
      })

      console.log('✅ Delegator Smart Account:', delegator.address)

      // Create delegation
      const delegationObj = createDelegation({
        to: HARDCODED_DELEGATE_ADDRESS,
        from: delegator.address,
        environment: delegator.environment,
        scope: {
          type: 'functionCall',
          targets: [HARDCODED_MANAGER_ADDRESS],
          selectors: ['claim(string)'],
        },
      })

      console.log('📋 Requesting signature from MetaMask...')
      const signature = await delegator.signDelegation({ delegation: delegationObj })
      const signedDelegation = { ...delegationObj, signature }

      console.log('✅ Delegation created and signed!')

      setDelegation(prev => ({
        ...prev,
        currentDelegation: signedDelegation,
        isLoading: false
      }))
      
    } catch (error: any) {
      console.error('❌ Error creating delegation:', error)
      setDelegation(prev => ({
        ...prev,
        error: error.message,
        isLoading: false
      }))
      throw error
    }
  }

  const getCurrentDelegation = () => delegation.currentDelegation

  return (
    <DelegationContext.Provider value={{
      delegation,
      createDelegation: createDelegationForUser,
      getCurrentDelegation,
    }}>
      {children}
    </DelegationContext.Provider>
  )
}

export function useDelegation() {
  const context = useContext(DelegationContext)
  if (context === undefined) {
    throw new Error('useDelegation must be used within a DelegationProvider')
  }
  return context
}

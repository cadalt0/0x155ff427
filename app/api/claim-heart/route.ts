import { NextRequest, NextResponse } from 'next/server'
import { http, createPublicClient, encodeFunctionData, createWalletClient } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { createExecution, ExecutionMode, getDeleGatorEnvironment } from '@metamask/delegation-toolkit'
import { DelegationManager } from '@metamask/delegation-toolkit/contracts'

// Chain configuration
const CHAIN = {
  id: 10143,
  name: 'Monad Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'Monad',
    symbol: 'MON',
  },
  rpcUrls: {
    default: { http: ['https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'] },
    public: { http: ['https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'] },
  },
  blockExplorers: {
    default: { name: 'Monad Explorer', url: 'https://testnet.monadexplorer.com' },
  },
  testnet: true,
}

const NODE_RPC_URL = 'https://monad-testnet.g.alchemy.com/v2/UNTqHeAIILNVFsogwn0bAjTDJTIlfq_N'

// Manager contract
const MANAGER_ADDRESS = '0x9dfCb84c22bF1a80852Cf310b3f6885242239471'
const MANAGER_ABI = [
  { inputs: [{ name: 'tokenName', type: 'string' }], name: 'claim', outputs: [], stateMutability: 'nonpayable', type: 'function' },
]

export async function POST(request: NextRequest) {
  try {
    console.log('🚀 API: Starting heart claim process...')
    
    const { delegationData } = await request.json()
    if (!delegationData?.signedDelegation) {
      return NextResponse.json({ error: 'No delegation data provided' }, { status: 400 })
    }
    
    const signedDelegation = delegationData.signedDelegation
    console.log('📁 API: Loaded delegation from request body')

    console.log('📋 API: Complete delegation data:')
    console.log('  📍 Delegator:', signedDelegation.delegator)
    console.log('  📍 Delegate:', signedDelegation.delegate)
    console.log('  🔑 Authority:', signedDelegation.authority)
    console.log('  🧂 Salt:', signedDelegation.salt)
    console.log('  ✍️ Signature:', signedDelegation.signature)
    console.log('  📋 Caveats:', JSON.stringify(signedDelegation.caveats, null, 2))

    if (!process.env.DELEGATE_PK) {
      throw new Error('DELEGATE_PK not found in environment variables')
    }

    const publicClient = createPublicClient({ 
      chain: CHAIN, 
      transport: http(NODE_RPC_URL, { timeout: 120000 }) 
    })

    const delegateEoa = privateKeyToAccount(process.env.DELEGATE_PK as `0x${string}`)
    console.log('🤖 API: Delegate EOA:', delegateEoa.address)
    
    const delegateWalletClient = createWalletClient({
      account: delegateEoa,
      chain: CHAIN,
      transport: http(NODE_RPC_URL, { timeout: 120000 })
    })

    const balance = await publicClient.getBalance({ address: delegateEoa.address })
    console.log('💰 API: EOA Balance:', balance.toString())

    const callData = encodeFunctionData({ 
      abi: MANAGER_ABI, 
      functionName: 'claim', 
      args: ['heart'] 
    })
    const executions = [createExecution({ target: MANAGER_ADDRESS, callData })]

    console.log('🔍 API: CallData:', callData)
    console.log('📋 Executions:', JSON.stringify(executions, (key, value) => 
      typeof value === 'bigint' ? value.toString() : value, 2))

    const redeemCalldata = DelegationManager.encode.redeemDelegations({
      delegations: [[signedDelegation]],
      modes: [ExecutionMode.SingleDefault],
      executions: [executions],
    })

    console.log('🔍 API: RedeemCalldata:', redeemCalldata)

    const transactionHash = await delegateWalletClient.sendTransaction({
      to: getDeleGatorEnvironment(CHAIN.id).DelegationManager,
      data: redeemCalldata,
      chain: CHAIN,
    })
    
    console.log('🧾 API: Transaction Hash:', transactionHash)

    return NextResponse.json({
      success: true,
      transactionHash,
    })

  } catch (error: any) {
    console.error('❌ API: Heart claim failed:', error)
    return NextResponse.json({
      success: false,
      error: error?.message || 'Unknown error occurred',
    }, { status: 500 })
  }
}

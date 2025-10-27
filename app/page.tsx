'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu'
import { Wallet, LogOut, Copy, ExternalLink, Smartphone } from 'lucide-react'
import { useWallet } from '@/components/WalletProvider'
import { useSmartAccount } from '@/components/SmartAccountProvider'
import { useDelegation } from '@/components/DelegationProvider'

export default function Home() {
  const { wallet, connect, disconnect } = useWallet()
  const { smartAccount } = useSmartAccount()
  const { delegation, createDelegation, getCurrentDelegation } = useDelegation()
  
  const [isCreatingDelegation, setIsCreatingDelegation] = useState(false)
  const [isClaiming, setIsClaiming] = useState(false)
  const [message, setMessage] = useState('')

  const formatAddress = (address: string) => {
    return `${address.slice(0, 10)}...${address.slice(-10)}`
  }

  const copyAddress = async () => {
    if (wallet.address) {
      await navigator.clipboard.writeText(wallet.address)
    }
  }

  const copySmartAccountAddress = async () => {
    if (smartAccount.address) {
      await navigator.clipboard.writeText(smartAccount.address)
    }
  }

  const openExplorer = (address: string) => {
    window.open(`https://testnet.monadexplorer.com/address/${address}`, '_blank')
  }

  const handleConnect = async () => {
    try {
      await connect()
      setMessage('✅ Wallet connected!')
    } catch (error: any) {
      setMessage(`❌ Error: ${error.message}`)
    }
  }

  const handleCreateDelegation = async () => {
    if (!wallet.address || !smartAccount.address) {
      setMessage('❌ Please connect wallet first')
      return
    }

    setIsCreatingDelegation(true)
    setMessage('Creating delegation...')
    
    try {
      await createDelegation(smartAccount.address, '0xbe397e8ca911009e5d0513b89f3ff8ca02d24c29')
      setMessage('✅ Delegation created and signed!')
    } catch (error: any) {
      setMessage(`❌ Error: ${error.message}`)
    } finally {
      setIsCreatingDelegation(false)
    }
  }

  const claimHeart = async () => {
    const signedDelegation = getCurrentDelegation()
    
    if (!signedDelegation) {
      setMessage('❌ Please create delegation first')
      return
    }

    setIsClaiming(true)
    setMessage('Claiming heart...')

    try {
      const response = await fetch('/api/claim-heart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delegationData: {
            delegator: smartAccount.address,
            delegate: '0xbe397e8ca911009e5d0513b89f3ff8ca02d24c29',
            signedDelegation
          }
        })
      })

      const data = await response.json()
      
      if (data.success) {
        setMessage(`✅ Heart claimed! Tx: ${data.transactionHash}`)
      } else {
        setMessage(`❌ Failed: ${data.error}`)
      }
    } catch (error: any) {
      setMessage(`❌ Error: ${error.message}`)
    } finally {
      setIsClaiming(false)
    }
  }

  const hasDelegation = !!getCurrentDelegation()

  if (!wallet.isConnected) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
        <div className="w-[400px] bg-white rounded-xl border border-purple-200 shadow-2xl p-6 space-y-4">
          <h1 className="text-2xl font-bold text-center mb-6 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
            ❤️ Heart Claim App
          </h1>
          
          <Button 
            onClick={handleConnect}
            className="w-full"
          >
            <Wallet className="w-4 h-4 mr-2" />
            Connect Wallet
          </Button>
          
          {message && (
            <div className="text-center text-gray-600 text-sm">
              {message}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <div className="w-[400px] bg-white rounded-xl border border-purple-200 shadow-2xl p-6 space-y-4">
        <h1 className="text-2xl font-bold text-center mb-4 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
          ❤️ Heart Claim via Delegation
        </h1>
        
        {/* Connected Wallet */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="w-full justify-start">
              <Wallet className="w-4 h-4 mr-2" />
              <span className="truncate">{formatAddress(wallet.address!)}</span>
              <Badge variant="secondary" className="ml-2">
                MON
              </Badge>
            </Button>
          </DropdownMenuTrigger>
          
          <DropdownMenuContent className="w-80" align="end">
            <div className="p-4 space-y-4">
              {/* Main Wallet Info */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Main Wallet</span>
                  <Badge variant="outline" className="text-xs">
                    Monad Testnet
                  </Badge>
                </div>
                
                <div className="flex items-center gap-2">
                  <code className="text-xs bg-gray-100 px-2 py-1 rounded flex-1 truncate">
                    {formatAddress(wallet.address!)}
                  </code>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={copyAddress}
                    className="h-6 w-6 p-0"
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openExplorer(wallet.address!)}
                    className="h-6 w-6 p-0"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </Button>
                </div>
              </div>

              {/* Smart Account Section */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium">Smart Account</span>
                  {smartAccount.address && (
                    <span className={`text-xs px-2 py-1 rounded ${
                      smartAccount.isDeployed 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {smartAccount.isDeployed ? 'Deployed' : 'Not Deployed'}
                    </span>
                  )}
                </div>
                
                {smartAccount.address && (
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-blue-50 px-2 py-1 rounded flex-1 truncate">
                      {formatAddress(smartAccount.address)}
                    </code>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={copySmartAccountAddress}
                      className="h-6 w-6 p-0"
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openExplorer(smartAccount.address!)}
                      className="h-6 w-6 p-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Disconnect */}
              <Button
                size="sm"
                variant="destructive"
                onClick={disconnect}
                className="w-full"
              >
                <LogOut className="w-3 h-3 mr-1" />
                Disconnect
              </Button>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Wallet Details */}
        <div className="border-t border-purple-200 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">💼 Main Wallet</span>
            <Badge variant="secondary" className="text-xs">Monad Testnet</Badge>
          </div>
          <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg px-3 py-2 border border-gray-200">
            <code className="text-xs text-gray-800">{wallet.address}</code>
          </div>
          
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">📱 Smart Account</span>
            {smartAccount.address && (
              <span className={`text-xs px-2 py-1 rounded font-semibold ${
                smartAccount.isDeployed 
                  ? 'bg-green-100 text-green-800 border border-green-300' 
                  : 'bg-yellow-100 text-yellow-800 border border-yellow-300'
              }`}>
                {smartAccount.isDeployed ? '✓ Deployed' : '⊙ Not Deployed'}
              </span>
            )}
          </div>
          {smartAccount.address && (
            <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg px-3 py-2 border border-blue-200">
              <code className="text-xs text-blue-800">{smartAccount.address}</code>
            </div>
          )}
        </div>

        {/* Delegation Section */}
        <div className="space-y-4">
          {!hasDelegation ? (
            <Button 
              onClick={handleCreateDelegation} 
              disabled={isCreatingDelegation || delegation.isLoading}
              className="w-full"
              size="lg"
            >
              {isCreatingDelegation ? 'Creating...' : '1. Create Delegation'}
            </Button>
          ) : (
            <>
              <div className="text-center text-green-600 font-medium">
                ✅ Delegation ready
              </div>
              <Button 
                onClick={claimHeart} 
                disabled={isClaiming}
                className="w-full"
                size="lg"
              >
                {isClaiming ? 'Claiming...' : '2. Claim Heart'}
              </Button>
            </>
          )}
          
          {message && (
            <div className="text-center text-gray-600 text-sm">
              {message}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

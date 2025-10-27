import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { WalletProvider } from "@/components/WalletProvider"
import { SmartAccountProvider } from "@/components/SmartAccountProvider"
import { DelegationProvider } from "@/components/DelegationProvider"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Heart Claim App",
  description: "Claim hearts using MetaMask delegation",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <WalletProvider>
          <SmartAccountProvider>
            <DelegationProvider>
              {children}
            </DelegationProvider>
          </SmartAccountProvider>
        </WalletProvider>
      </body>
    </html>
  )
}


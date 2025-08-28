'use client';

import { useState, useEffect } from 'react';
import { ConnectButton, useCurrentAccount, useSuiClient } from '@mysten/dapp-kit';

interface WalletConnectionProps {
  refreshKey?: number;
}

export function WalletConnection({ refreshKey = 0 }: WalletConnectionProps) {
  const currentAccount = useCurrentAccount();
  const client = useSuiClient();
  const [balance, setBalance] = useState<string>('');
  const [isLoadingBalance, setIsLoadingBalance] = useState(false);

  // Fetch SUI balance when account is connected
  useEffect(() => {
    const fetchBalance = async () => {
      if (!currentAccount) {
        setBalance('');
        return;
      }

      setIsLoadingBalance(true);
      try {
        const balanceResult = await client.getBalance({
          owner: currentAccount.address,
          coinType: '0x2::sui::SUI',
        });

        // Convert from MIST to SUI (divide by 1 billion)
        const suiBalance = (parseInt(balanceResult.totalBalance) / 1_000_000_000).toFixed(4);
        setBalance(suiBalance);
      } catch (error) {
        console.error('Error fetching balance:', error);
        setBalance('Error');
      } finally {
        setIsLoadingBalance(false);
      }
    };

    fetchBalance();
  }, [currentAccount, client, refreshKey]);

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-3 mb-4">
        <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg flex items-center justify-center">
          <span className="text-white text-sm font-bold">👛</span>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          {currentAccount ? 'Wallet Connected' : 'Connect Your Wallet'}
        </h2>
      </div>

      {currentAccount ? (
        <div className="bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20 rounded-2xl p-6 border border-green-200/50 dark:border-green-700/50">
          <div className="flex items-start justify-between">
            <div className="space-y-3 flex-1">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm font-semibold text-green-700 dark:text-green-300">Connected</span>
              </div>
              
              <div className="space-y-2">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Address</p>
                  <p className="font-mono text-sm text-gray-800 dark:text-gray-200 bg-white/70 dark:bg-gray-800/70 px-3 py-2 rounded-lg border">
                    {currentAccount.address.slice(0, 12)}...{currentAccount.address.slice(-8)}
                  </p>
                </div>
                
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Balance</p>
                  <div className="flex items-center space-x-2">
                    <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {isLoadingBalance ? (
                        <span className="animate-pulse">●●●</span>
                      ) : (
                        `${balance} SUI`
                      )}
                    </p>
                    {!isLoadingBalance && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        ≈ ${(parseFloat(balance) * 2.1).toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="ml-4">
              <ConnectButton />
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-800 dark:to-slate-800 rounded-2xl p-8 border border-gray-200 dark:border-gray-700 text-center">
          <div className="mb-6">
            <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">🔌</span>
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              Ready to start tipping?
            </h3>
            <p className="text-gray-600 dark:text-gray-300 text-sm max-w-sm mx-auto">
              Connect your Sui wallet to send tips with zero gas fees through Enoki's sponsored transactions.
            </p>
          </div>
          
          <div className="flex justify-center">
            <ConnectButton />
          </div>

          <div className="mt-6 flex items-center justify-center space-x-4 text-xs text-gray-500 dark:text-gray-400">
            <div className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              <span>Secure</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
              <span>Gas-Free</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
              <span>Instant</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
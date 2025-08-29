'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSuiClient, useCurrentAccount } from '@mysten/dapp-kit';
import { Transaction } from '@mysten/sui/transactions';
import { useSponsoredTransaction } from '@/hooks/useSponsoredTransaction';

const PACKAGE_ID = process.env.NEXT_PUBLIC_PACKAGE_ID || '0x0';
const TIP_JAR_ID = process.env.NEXT_PUBLIC_TIP_JAR_ID || '0x0';

interface TipJarStats {
  owner: string;
  totalTips: string;
  tipCount: string;
}

interface TipJarProps {
  refreshKey?: number;
  onTipSuccess?: () => void;
}

export function TipJar({ refreshKey = 0, onTipSuccess }: TipJarProps) {
  const [tipAmount, setTipAmount] = useState('');
  const [tipJarStats, setTipJarStats] = useState<TipJarStats | null>(null);

  const { executeSponsoredTransaction, isLoading } = useSponsoredTransaction();
  const client = useSuiClient();
  const currentAccount = useCurrentAccount();

  // Preset tip amounts
  const presetAmounts = ['0.1', '0.5', '1.0', '5.0'];

  // Fetch tip jar statistics - using useCallback to make it reusable
  const fetchTipJarStats = useCallback(async () => {
    if (!TIP_JAR_ID || TIP_JAR_ID === '0x0') return;

    try {
      console.log('Fetching tip jar stats for ID:', TIP_JAR_ID);
      const tipJarObject = await client.getObject({
        id: TIP_JAR_ID,
        options: {
          showContent: true,
        },
      });

      console.log('Tip jar object response:', JSON.stringify(tipJarObject, null, 2));

      if (tipJarObject.data?.content && 'fields' in tipJarObject.data.content) {
        const fields = tipJarObject.data.content.fields as Record<string, unknown>;
        console.log('Tip jar fields:', JSON.stringify(fields, null, 2));
        console.log('Available field keys:', Object.keys(fields));
        
        const newStats = {
          owner: String(fields.owner || ''),
          totalTips: String(fields.balance || '0'), // This is the total SUI amount
          tipCount: String(fields.total_tips || '0'), // This is the count of tips
        };
        
        console.log('Setting new stats:', JSON.stringify(newStats, null, 2));
        setTipJarStats(newStats);
      } else {
        console.log('No valid content found in tip jar object');
      }
    } catch (error) {
      console.error('Error fetching tip jar stats:', error);
    }
  }, [client, TIP_JAR_ID]);

  // Fetch tip jar statistics on mount and refreshKey change
  useEffect(() => {
    fetchTipJarStats();
  }, [fetchTipJarStats, refreshKey]);

  const sendTip = async () => {
    if (!currentAccount || !tipAmount || !PACKAGE_ID || !TIP_JAR_ID) {
      alert('Please connect wallet, enter tip amount, and ensure contract is configured');
      return;
    }

    const tipInMist = Math.floor(parseFloat(tipAmount) * 1_000_000_000); // Convert SUI to MIST
    if (tipInMist <= 0) {
      alert('Please enter a valid tip amount');
      return;
    }

    try {
      const tx = new Transaction();
      
      // Get user's SUI coins
      const coins = await client.getCoins({
        owner: currentAccount.address,
        coinType: '0x2::sui::SUI',
      });

      if (!coins.data.length) {
        alert('No SUI coins found in wallet');
        return;
      }

      // Find a coin with sufficient balance or use the largest coin
      let selectedCoin = coins.data[0];
      for (const coin of coins.data) {
        if (parseInt(coin.balance) >= tipInMist) {
          selectedCoin = coin;
          break;
        }
        if (parseInt(coin.balance) > parseInt(selectedCoin.balance)) {
          selectedCoin = coin;
        }
      }

      if (parseInt(selectedCoin.balance) < tipInMist) {
        alert(`Insufficient balance. Need ${tipAmount} SUI but largest coin has ${(parseInt(selectedCoin.balance) / 1_000_000_000).toFixed(4)} SUI`);
        return;
      }

      // Split coin for the tip amount
      const [tipCoin] = tx.splitCoins(tx.object(selectedCoin.coinObjectId), [tipInMist]);

      // Call the send_tip function
      tx.moveCall({
        target: `${PACKAGE_ID}::tip_jar::tip`,
        arguments: [
          tx.object(TIP_JAR_ID),
          tipCoin,
        ],
      });

      await executeSponsoredTransaction(tx, {
        onSuccess: async (result) => {
          console.log('Tip sent successfully:', result);
          alert(`Tip of ${tipAmount} SUI sent successfully! (Gas-free transaction)`);
          setTipAmount('');
          
          // Wait for blockchain to finalize and refetch stats multiple times
          const refetchWithRetries = async (attempts = 0) => {
            if (attempts >= 5) return; // Max 5 attempts
            
            setTimeout(async () => {
              await fetchTipJarStats();
              refetchWithRetries(attempts + 1);
            }, (attempts + 1) * 2000); // 2s, 4s, 6s, 8s, 10s delays
          };
          
          refetchWithRetries();
          onTipSuccess?.(); // This will also trigger a refresh via refreshKey
        },
        onError: (error) => {
          console.error('Error sending tip:', error);
          const errorMessage = error instanceof Error ? error.message : String(error);
          alert(`Error sending tip: ${errorMessage}`);
        },
      });
    } catch (error) {
      console.error('Error creating tip transaction:', error);
      alert('Error creating transaction. Please try again.');
    }
  };

  if (!currentAccount) {
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-8 h-8 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-lg flex items-center justify-center">
            <span className="text-white text-sm font-bold">💰</span>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Send Tips</h2>
        </div>

        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 rounded-2xl p-8 border border-yellow-200/50 dark:border-yellow-700/50 text-center">
          <div className="w-16 h-16 bg-yellow-200 dark:bg-yellow-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">🔒</span>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            Wallet Required
          </h3>
          <p className="text-gray-600 dark:text-gray-300">
            Please connect your wallet above to start sending tips.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-3 mb-4">
        <div className="w-8 h-8 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-lg flex items-center justify-center">
          <span className="text-white text-sm font-bold">💰</span>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Send Tips</h2>
      </div>

      {/* Tip Jar Statistics */}
      {tipJarStats && (
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-2xl p-6 border border-purple-200/50 dark:border-purple-700/50">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center">
            <span className="mr-2">📊</span>
            Statistics
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-white/70 dark:bg-gray-800/70 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {(parseInt(tipJarStats.totalTips) / 1_000_000_000).toFixed(3)}
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">Total SUI</p>
            </div>
            <div className="bg-white/70 dark:bg-gray-800/70 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">{tipJarStats.tipCount}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400 font-medium">Tips Count</p>
            </div>
            <div className="col-span-2 md:col-span-1 bg-white/70 dark:bg-gray-800/70 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-600 dark:text-gray-400 font-medium mb-1">Owner</p>
              <p className="text-sm font-mono text-gray-800 dark:text-gray-200">
                {tipJarStats.owner.slice(0, 6)}...{tipJarStats.owner.slice(-4)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Send Tip Section */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-2xl p-6 border border-blue-200/50 dark:border-blue-700/50">
        <div className="space-y-6">
          {/* Preset amounts */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
              Quick Select (SUI)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {presetAmounts.map((amount) => (
                <button
                  key={amount}
                  onClick={() => setTipAmount(amount)}
                  className={`py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                    tipAmount === amount
                      ? 'bg-blue-500 text-white shadow-lg scale-105'
                      : 'bg-white/70 dark:bg-gray-800/70 text-gray-700 dark:text-gray-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border border-gray-200 dark:border-gray-600'
                  }`}
                  disabled={isLoading}
                >
                  {amount}
                </button>
              ))}
            </div>
          </div>

          {/* Custom amount */}
          <div>
            <label htmlFor="tip-amount" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
              Custom Amount (SUI)
            </label>
            <div className="relative">
              <input
                type="number"
                id="tip-amount"
                value={tipAmount}
                onChange={(e) => setTipAmount(e.target.value)}
                className="w-full px-4 py-3 bg-white/70 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 text-lg font-medium"
                placeholder="Enter custom amount..."
                step="0.001"
                min="0"
                disabled={isLoading}
              />
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 font-medium">
                SUI
              </div>
            </div>
          </div>

          {/* Gas-free indicator */}
          <div className="flex items-center justify-center space-x-2 text-sm text-green-700 dark:text-green-300 bg-green-100/70 dark:bg-green-900/30 py-3 px-4 rounded-xl border border-green-200/50 dark:border-green-700/50">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span className="font-medium">⚡ Gas-Free Transaction via Enoki</span>
          </div>

          <button
            onClick={sendTip}
            disabled={isLoading || !tipAmount || parseFloat(tipAmount) <= 0}
            className={`w-full py-4 px-6 rounded-xl font-bold text-lg transition-all duration-300 transform ${
              isLoading || !tipAmount || parseFloat(tipAmount) <= 0
                ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl hover:scale-105 active:scale-95'
            }`}
          >
            {isLoading ? (
              <span className="flex items-center justify-center space-x-2">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                <span>Sending Tip (Gas-Free)...</span>
              </span>
            ) : (
              <span className="flex items-center justify-center space-x-2">
                <span>💸</span>
                <span>Send Tip ({tipAmount ? `${tipAmount} SUI` : 'Free'})</span>
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 rounded-2xl p-6 border border-indigo-200/50 dark:border-indigo-700/50">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center">
          <span className="mr-2">💡</span>
          How it works
        </h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold mt-0.5">1</div>
              <p className="text-sm text-gray-700 dark:text-gray-300">Select or enter the amount you want to tip</p>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold mt-0.5">2</div>
              <p className="text-sm text-gray-700 dark:text-gray-300">Click "Send Tip" to initiate the transaction</p>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold mt-0.5">3</div>
              <p className="text-sm text-gray-700 dark:text-gray-300">Transaction is sponsored (gas-free) via Enoki</p>
            </div>
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold mt-0.5">4</div>
              <p className="text-sm text-gray-700 dark:text-gray-300">Tips are sent directly to the jar owner</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
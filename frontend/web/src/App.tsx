import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface TalentRequest {
  id: string;
  name: string;
  description: string;
  encryptedValue: string;
  publicValue1: number;
  publicValue2: number;
  timestamp: number;
  creator: string;
  isVerified: boolean;
  decryptedValue: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [talentRequests, setTalentRequests] = useState<TalentRequest[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingRequest, setCreatingRequest] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending", 
    message: "" 
  });
  const [newRequestData, setNewRequestData] = useState({ 
    name: "", 
    description: "", 
    encryptedSalary: "", 
    level: "1", 
    type: "1" 
  });
  const [selectedRequest, setSelectedRequest] = useState<TalentRequest | null>(null);
  const [decryptedValue, setDecryptedValue] = useState<number | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterLevel, setFilterLevel] = useState("all");
  const [stats, setStats] = useState({ total: 0, verified: 0, avgLevel: 0, recent: 0 });

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting } = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized) return;
      if (fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setTalentRequests([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const requestsList: TalentRequest[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          requestsList.push({
            id: businessId,
            name: businessData.name,
            description: businessData.description,
            encryptedValue: businessId,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            timestamp: Number(businessData.timestamp),
            creator: businessData.creator,
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
        } catch (e) {
          console.error('Error loading business data:', e);
        }
      }
      
      setTalentRequests(requestsList);
      
      const total = requestsList.length;
      const verified = requestsList.filter(r => r.isVerified).length;
      const avgLevel = total > 0 ? requestsList.reduce((sum, r) => sum + r.publicValue1, 0) / total : 0;
      const recent = requestsList.filter(r => Date.now()/1000 - r.timestamp < 60 * 60 * 24 * 7).length;
      
      setStats({ total, verified, avgLevel, recent });
    } catch (e) {
      console.error('Failed to load data:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setTalentRequests([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create requests" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Wait for FHEVM initialization" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createRequest = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingRequest(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating encrypted request..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract");
      
      const salaryValue = parseInt(newRequestData.encryptedSalary) || 0;
      const businessId = `talent-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, salaryValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newRequestData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        parseInt(newRequestData.level) || 0,
        parseInt(newRequestData.type) || 0,
        newRequestData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for confirmation..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Request created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewRequestData({ name: "", description: "", encryptedSalary: "", level: "1", type: "1" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingRequest(false); 
    }
  };

  const handleDecryptClick = async (request: TalentRequest) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    return await decryptData(request.id);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying decryption..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      
      setTransactionStatus({ visible: true, status: "success", message: "Data decrypted!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Data already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed: " + (e.message || "Unknown error") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const handleCheckAvailability = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) throw new Error("No contract");
      
      const isAvailable = await contract.isAvailable();
      if (isAvailable) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Contract is available" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      }
    } catch (e) {
      console.error('Check availability failed:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Check failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  const filteredRequests = talentRequests.filter(request => {
    const matchesSearch = request.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         request.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLevel = filterLevel === "all" || request.publicValue1.toString() === filterLevel;
    return matchesSearch && matchesLevel;
  });

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Loading Shadow Talent Scout...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>Shadow Talent Scout</h1>
          <p>FHE-encrypted talent matching</p>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={handleCheckAvailability} 
            className="availability-btn"
          >
            Check Availability
          </button>
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
          >
            + Encrypt Request
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-content">
        <div className="left-panel">
          <div className="stats-panel">
            <h3>Encrypted Stats</h3>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{stats.total}</div>
                <div className="stat-label">Total Requests</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.verified}</div>
                <div className="stat-label">Verified</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.avgLevel.toFixed(1)}</div>
                <div className="stat-label">Avg Level</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.recent}</div>
                <div className="stat-label">This Week</div>
              </div>
            </div>
          </div>
          
          <div className="search-panel">
            <h3>Search & Filter</h3>
            <div className="search-box">
              <input 
                type="text" 
                placeholder="Search requests..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="filter-options">
              <label>Level Filter:</label>
              <select value={filterLevel} onChange={(e) => setFilterLevel(e.target.value)}>
                <option value="all">All Levels</option>
                {[1,2,3,4,5,6,7,8,9,10].map(level => (
                  <option key={level} value={level.toString()}>Level {level}</option>
                ))}
              </select>
            </div>
          </div>
          
          <div className="chart-panel">
            <h3>Encrypted Salary Distribution</h3>
            <div className="chart-placeholder">
              {talentRequests.length === 0 ? (
                <p>No data to display</p>
              ) : (
                <div className="chart-bars">
                  {[1,2,3,4,5].map(level => {
                    const count = talentRequests.filter(r => r.publicValue1 === level).length;
                    const percentage = (count / talentRequests.length) * 100;
                    return (
                      <div key={level} className="chart-bar">
                        <div className="bar-label">L{level}</div>
                        <div className="bar-container">
                          <div 
                            className="bar-fill" 
                            style={{ width: `${percentage}%` }}
                          >
                            <span className="bar-value">{count}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div className="right-panel">
          <div className="panel-header">
            <h2>Encrypted Talent Requests</h2>
            <button 
              onClick={loadData} 
              className="refresh-btn" 
              disabled={isRefreshing}
            >
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
          
          <div className="requests-list">
            {filteredRequests.length === 0 ? (
              <div className="no-requests">
                <p>No encrypted requests found</p>
                {!isConnected ? (
                  <p>Connect wallet to create first request</p>
                ) : (
                  <button 
                    className="create-btn"
                    onClick={handleCreateClick}
                  >
                    Create First Request
                  </button>
                )}
              </div>
            ) : filteredRequests.map((request) => (
              <div 
                className={`request-item ${selectedRequest?.id === request.id ? "selected" : ""} ${request.isVerified ? "verified" : ""}`} 
                key={request.id}
                onClick={() => {
                  setSelectedRequest(request);
                  setDecryptedValue(null);
                }}
              >
                <div className="request-title">{request.name}</div>
                <div className="request-description">{request.description}</div>
                <div className="request-meta">
                  <span>Level: {request.publicValue1}/10</span>
                  <span>Type: {request.publicValue2 === 1 ? "Full-time" : request.publicValue2 === 2 ? "Part-time" : "Remote"}</span>
                  <span>{new Date(request.timestamp * 1000).toLocaleDateString()}</span>
                </div>
                <div className="request-status">
                  Salary: {request.isVerified ? 
                    <span className="verified-salary">{request.decryptedValue} (Verified)</span> : 
                    <span className="encrypted-salary">🔒 FHE Encrypted</span>
                  }
                </div>
                <div className="request-creator">By: {request.creator.substring(0, 6)}...{request.creator.substring(38)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="create-modal">
            <div className="modal-header">
              <h2>New Encrypted Request</h2>
              <button onClick={() => setShowCreateModal(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="fhe-notice">
                <strong>FHE Encryption</strong>
                <p>Salary will be encrypted with Zama FHE (Integer only)</p>
              </div>
              
              <div className="form-group">
                <label>Position Name *</label>
                <input 
                  type="text" 
                  value={newRequestData.name} 
                  onChange={(e) => setNewRequestData({...newRequestData, name: e.target.value})} 
                  placeholder="Enter position..." 
                />
              </div>
              
              <div className="form-group">
                <label>Description *</label>
                <textarea 
                  value={newRequestData.description} 
                  onChange={(e) => setNewRequestData({...newRequestData, description: e.target.value})} 
                  placeholder="Enter description..." 
                  rows={3}
                />
              </div>
              
              <div className="form-group">
                <label>Encrypted Salary (Integer) *</label>
                <input 
                  type="number" 
                  value={newRequestData.encryptedSalary} 
                  onChange={(e) => setNewRequestData({...newRequestData, encryptedSalary: e.target.value})} 
                  placeholder="Enter salary..." 
                  step="1"
                  min="0"
                />
                <div className="data-type-label">FHE Encrypted Integer</div>
              </div>
              
              <div className="form-group">
                <label>Position Level (1-10)</label>
                <select 
                  value={newRequestData.level} 
                  onChange={(e) => setNewRequestData({...newRequestData, level: e.target.value})}
                >
                  {[1,2,3,4,5,6,7,8,9,10].map(level => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </select>
              </div>
              
              <div className="form-group">
                <label>Position Type</label>
                <select 
                  value={newRequestData.type} 
                  onChange={(e) => setNewRequestData({...newRequestData, type: e.target.value})}
                >
                  <option value="1">Full-time</option>
                  <option value="2">Part-time</option>
                  <option value="3">Remote</option>
                </select>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={createRequest} 
                disabled={creatingRequest || isEncrypting || !newRequestData.name || !newRequestData.description || !newRequestData.encryptedSalary} 
                className="submit-btn"
              >
                {creatingRequest || isEncrypting ? "Encrypting..." : "Create Request"}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {selectedRequest && (
        <div className="modal-overlay">
          <div className="detail-modal">
            <div className="modal-header">
              <h2>Request Details</h2>
              <button onClick={() => {
                setSelectedRequest(null);
                setDecryptedValue(null);
              }} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="info-grid">
                <div className="info-item">
                  <span>Position:</span>
                  <strong>{selectedRequest.name}</strong>
                </div>
                <div className="info-item">
                  <span>Creator:</span>
                  <strong>{selectedRequest.creator.substring(0, 6)}...{selectedRequest.creator.substring(38)}</strong>
                </div>
                <div className="info-item">
                  <span>Created:</span>
                  <strong>{new Date(selectedRequest.timestamp * 1000).toLocaleDateString()}</strong>
                </div>
                <div className="info-item">
                  <span>Level:</span>
                  <strong>{selectedRequest.publicValue1}/10</strong>
                </div>
                <div className="info-item">
                  <span>Type:</span>
                  <strong>
                    {selectedRequest.publicValue2 === 1 ? "Full-time" : 
                     selectedRequest.publicValue2 === 2 ? "Part-time" : "Remote"}
                  </strong>
                </div>
              </div>
              
              <div className="description-section">
                <h4>Description</h4>
                <p>{selectedRequest.description}</p>
              </div>
              
              <div className="encryption-section">
                <h4>Encrypted Salary Data</h4>
                <div className="data-row">
                  <div className="data-label">Encrypted Value:</div>
                  <div className="data-value">
                    {selectedRequest.isVerified ? 
                      `${selectedRequest.decryptedValue} (Verified)` : 
                      decryptedValue !== null ? 
                      `${decryptedValue} (Decrypted)` : 
                      "🔒 FHE Encrypted"
                    }
                  </div>
                  {!isConnected ? (
                    <button 
                      className="decrypt-btn disabled"
                      title="Connect wallet to decrypt"
                    >
                      Connect to Decrypt
                    </button>
                  ) : !isInitialized ? (
                    <button 
                      className="decrypt-btn disabled"
                      title="FHEVM initializing..."
                    >
                      Initializing...
                    </button>
                  ) : (
                    <button 
                      className={`decrypt-btn ${(selectedRequest.isVerified || decryptedValue !== null) ? 'decrypted' : ''}`}
                      onClick={async () => {
                        const value = await handleDecryptClick(selectedRequest);
                        if (value !== null) setDecryptedValue(value);
                      }} 
                      disabled={isDecrypting || fheIsDecrypting}
                    >
                      {isDecrypting || fheIsDecrypting ? (
                        "Decrypting..."
                      ) : selectedRequest.isVerified ? (
                        "✅ Verified"
                      ) : decryptedValue !== null ? (
                        "🔄 Re-decrypt"
                      ) : (
                        "🔓 Decrypt"
                      )}
                    </button>
                  )}
                </div>
              </div>
              
              {(selectedRequest.isVerified || decryptedValue !== null) && (
                <div className="analysis-section">
                  <h4>Salary Analysis</h4>
                  <div className="salary-analysis">
                    <div className="analysis-value">
                      <span>Encrypted Salary:</span>
                      <strong>
                        {selectedRequest.isVerified ? 
                          `${selectedRequest.decryptedValue}` : 
                          `${decryptedValue}`
                        }
                      </strong>
                    </div>
                    <div className="analysis-bar">
                      <div 
                        className="bar-fill" 
                        style={{ 
                          width: `${Math.min(100, ((selectedRequest.isVerified ? selectedRequest.decryptedValue : decryptedValue || 0) / 1000) * 100)}%` 
                        }}
                      >
                        <span className="bar-text">
                          {selectedRequest.isVerified ? selectedRequest.decryptedValue : decryptedValue}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="modal-footer">
              <button onClick={() => {
                setSelectedRequest(null);
                setDecryptedValue(null);
              }} className="close-btn">Close</button>
            </div>
          </div>
        </div>
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TalentShadow is ZamaEthereumConfig {
    
    struct TalentData {
        string name;                    
        euint32 encryptedValue;        
        uint256 publicValue1;          
        uint256 publicValue2;          
        string description;            
        address creator;               
        uint256 timestamp;             
        uint32 decryptedValue; 
        bool isVerified; 
    }
    

    mapping(string => TalentData) public talentData;
    
    string[] public talentIds;
    
    event TalentDataCreated(string indexed talentId, address indexed creator);
    event DecryptionVerified(string indexed talentId, uint32 decryptedValue);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function createTalentData(
        string calldata talentId,
        string calldata name,
        externalEuint32 encryptedValue,
        bytes calldata inputProof,
        uint256 publicValue1,
        uint256 publicValue2,
        string calldata description
    ) external {
        require(bytes(talentData[talentId].name).length == 0, "Talent data already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedValue, inputProof)), "Invalid encrypted input");
        
        talentData[talentId] = TalentData({
            name: name,
            encryptedValue: FHE.fromExternal(encryptedValue, inputProof),
            publicValue1: publicValue1,
            publicValue2: publicValue2,
            description: description,
            creator: msg.sender,
            timestamp: block.timestamp,
            decryptedValue: 0,
            isVerified: false
        });
        
        FHE.allowThis(talentData[talentId].encryptedValue);
        
        FHE.makePubliclyDecryptable(talentData[talentId].encryptedValue);
        
        talentIds.push(talentId);
        
        emit TalentDataCreated(talentId, msg.sender);
    }
    
    function verifyDecryption(
        string calldata talentId, 
        bytes memory abiEncodedClearValue,
        bytes memory decryptionProof
    ) external {
        require(bytes(talentData[talentId].name).length > 0, "Talent data does not exist");
        require(!talentData[talentId].isVerified, "Data already verified");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(talentData[talentId].encryptedValue);
        
        FHE.checkSignatures(cts, abiEncodedClearValue, decryptionProof);
        
        uint32 decodedValue = abi.decode(abiEncodedClearValue, (uint32));
        
        talentData[talentId].decryptedValue = decodedValue;
        talentData[talentId].isVerified = true;
        
        emit DecryptionVerified(talentId, decodedValue);
    }
    
    function getEncryptedValue(string calldata talentId) external view returns (euint32) {
        require(bytes(talentData[talentId].name).length > 0, "Talent data does not exist");
        return talentData[talentId].encryptedValue;
    }
    
    function getTalentData(string calldata talentId) external view returns (
        string memory name,
        uint256 publicValue1,
        uint256 publicValue2,
        string memory description,
        address creator,
        uint256 timestamp,
        bool isVerified,
        uint32 decryptedValue
    ) {
        require(bytes(talentData[talentId].name).length > 0, "Talent data does not exist");
        TalentData storage data = talentData[talentId];
        
        return (
            data.name,
            data.publicValue1,
            data.publicValue2,
            data.description,
            data.creator,
            data.timestamp,
            data.isVerified,
            data.decryptedValue
        );
    }
    
    function getAllTalentIds() external view returns (string[] memory) {
        return talentIds;
    }
    
    function isAvailable() public pure returns (bool) {
        return true;
    }
}
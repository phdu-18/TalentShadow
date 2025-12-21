# Shadow Talent Scout: Streamlining Recruitment with Confidentiality

Shadow Talent Scout is an innovative recruitment platform that enables employers to publish encrypted job requirements and discover candidates without revealing their organizational identity. At its core, this groundbreaking service is powered by **Zama's Fully Homomorphic Encryption technology (FHE)**, enabling secure interactions while preserving confidentiality throughout the hiring process.

## The Problem 

In today's digital age, privacy is paramount, especially in recruitment where sensitive information about both employers and potential candidates is often exchanged. Traditional hiring methods can expose organizations to security risks, including data leaks and workplace biases, as the identities of the entities involved can be traced and scrutinized. Therefore, companies face challenges in sourcing talent discreetly while ensuring that candidate information remains private.

## The FHE Solution

Fully Homomorphic Encryption (FHE) provides a robust solution to these issues by allowing computations to be performed on encrypted data. This capability means that employers can publish job requirements and receive candidate recommendations without ever exposing their identities or sensitive data. Using **Zama's open-source libraries**, including **Concrete** and **TFHE-rs**, the Shadow Talent Scout implements secure, encrypted interactions that maintain confidentiality and integrity throughout the recruitment process. This transformative technology allows for anonymous interviews and secure contract signing, ensuring both parties can engage without fear of exposure.

## Key Features

✨ Shadow Talent Scout offers a suite of powerful features designed to elevate the recruitment experience:

1. **Encrypted Job Requirement Posting**: Employers can create and publish job listings that are encrypted to protect their identity.
2. **Bidirectional Homomorphic Recommendations**: Candidates are recommended based on encrypted preferences and qualifications, ensuring unbiased results.
3. **Anonymous Interview Communication**: Facilitates secure messaging between candidates and employers without disclosing personal information.
4. **Privacy-Preserving Contract Signing**: Use encrypted signatures to finalize agreements, ensuring that neither party reveals their identity.

## Technology Stack

Shadow Talent Scout leverages a sophisticated technology stack:

- **Zama FHE SDK**: The backbone of our encryption methods, enabling secure data handling.
- **Node.js**: For running the backend services efficiently.
- **Hardhat**: A development environment that facilitates smart contract deployment and testing.
- **IPFS**: For decentralized storage solutions (optional for storing non-sensitive data).

## Directory Structure

Here’s a glimpse into the project’s structure:
TalentShadow/
│
├── contracts/
│   └── TalentShadow.sol       # Smart contract for managing recruitment
│
├── src/
│   ├── server.js              # Server logic
│   └── routes/
│       └── api.js             # API endpoints
│
├── utils/
│   ├── encryption.js           # Encryption utilities
│   └── validation.js           # Input validation
│
├── tests/
│   └── TalentShadow.test.js    # Unit tests for the smart contract
│
├── package.json                # Package configuration
└── README.md                   # Documentation

## Installation Guide

To set up Shadow Talent Scout on your local machine, follow these steps:

1. Ensure you have **Node.js** (version 14.x or later) and **Hardhat** installed. If not, please install them first.
2. Download this project and navigate to the project directory.
3. Run the following command to install dependencies, including the necessary Zama FHE libraries:bash
   npm install

> **Important**: Do not use `git clone` or any URLs to download this project. Ensure you have the complete project files.

## Build & Run Guide

After the installation is complete, follow these commands to compile and run the project:

1. **Compile the Smart Contracts**:bash
   npx hardhat compile

2. **Run Tests** (optional, but recommended):bash
   npx hardhat test

3. **Start the Application**:bash
   node src/server.js

Your recruitment platform should now be up and running, ready for encrypted job postings and candidate interactions!

## Sample Code Snippet

To demonstrate how the core functionality works, here’s a code snippet that showcases how an employer can post a job requirement securely:javascript
const { encryptJobRequirement } = require('./utils/encryption');

// Function to post a job requirement
async function postJob(requirements) {
    // Encrypt the job requirements
    const encryptedRequirements = await encryptJobRequirement(requirements);
    
    // Save the encrypted job to the database
    await db.saveJob({ requirements: encryptedRequirements });

    console.log('Job requirement posted securely!');
}

// Example usage
postJob({
    title: "Software Engineer",
    skills: ["JavaScript", "React", "Node.js"],
    location: "Remote"
});

This example illustrates how employers can utilize our utility functions to securely encrypt and post job requirements while shielding their identity.

## Acknowledgements

### Powered by Zama

We want to express our gratitude to the amazing team at Zama for their pioneering work in Fully Homomorphic Encryption. Their open-source tools empower us to build confidential blockchain applications, creating a safer and more private hiring landscape. 

Thank you for helping us make recruitment more secure and anonymous!
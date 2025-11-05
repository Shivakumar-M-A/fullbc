// --- CORE DEPENDENCIES ---
const express = require('express');
// const mysql = require('mysql2'); // <-- REMOVED
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cors = require('cors');
const { Web3 } = require('web3');
const { GoogleGenerativeAI } = require("@google/generative-ai"); // Official Google AI SDK
require('dotenv').config(); // Loads environment variables from .env file

// --- INITIALIZATIONS ---
const app = express();
// Securely initialize the Google AI Client using the API key from your .env file
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// --- MIDDLEWARE SETUP ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// --- DATABASE CONNECTION (REMOVED) ---
// const db = mysql.createPool(...).promise(); // <-- REMOVED

// --- IPFS & BLOCKCHAIN SETUP ---
let ipfs; // IPFS is initialized asynchronously at server startup
const web3 = new Web3('http://127.0.0.1:7545');

// --- SENDER/ADMIN ACCOUNT (Used for ALL transactions) ---
// !! Make sure this account has ETH on your local Ganache network
const senderAddress = '0xf57A3142631bf9f99FD24d5c530Ee2F0f399A82B'; // Your Ganache account
const privateKey = '0x09fc489a3f67081b66e0c0efb826635b55ff10e69a65f7ac2dc5103b46b289d6'; // Its private key
web3.eth.accounts.wallet.add(privateKey); // Add server's wallet

// --- CONTRACT: MedicalRecord (Original) ---
const contractABI =[
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "string",
				"name": "patientId",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "details",
				"type": "string"
			}
		],
		"name": "AppointmentBooked",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "string",
				"name": "patientId",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "granteeId",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "status",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			}
		],
		"name": "ConsentManaged",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "string",
				"name": "patientId",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "doctorId",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			}
		],
		"name": "HistoryAccessed",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "string",
				"name": "patientId",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "doctorId",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "cid",
				"type": "string"
			}
		],
		"name": "RecordUpdated",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_patientId",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_doctorName",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_disease",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_cid",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "_timestamp",
				"type": "uint256"
			}
		],
		"name": "addPrescription",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "consentLog",
		"outputs": [
			{
				"internalType": "string",
				"name": "granteeId",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "accessLevel",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "duration",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "status",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_patientId",
				"type": "string"
			}
		],
		"name": "getConsentLog",
		"outputs": [
			{
				"components": [
					{
						"internalType": "string",
						"name": "granteeId",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "accessLevel",
						"type": "string"
					},
					{
						"internalType": "uint256",
						"name": "duration",
						"type": "uint256"
					},
					{
						"internalType": "string",
						"name": "status",
						"type": "string"
					},
					{
						"internalType": "uint256",
						"name": "timestamp",
						"type": "uint256"
					}
				],
				"internalType": "struct MedicalRecord.Consent[]",
				"name": "",
				"type": "tuple[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_patientId",
				"type": "string"
			}
		],
		"name": "getHistory",
		"outputs": [
			{
				"components": [
					{
						"internalType": "string",
						"name": "doctorName",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "disease",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "cid",
						"type": "string"
					},
					{
						"internalType": "uint256",
						"name": "timestamp",
						"type": "uint256"
					}
				],
				"internalType": "struct MedicalRecord.Prescription[]",
				"name": "",
				"type": "tuple[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_patientId",
				"type": "string"
			}
		],
		"name": "getTransactionLog",
		"outputs": [
			{
				"components": [
					{
						"internalType": "uint256",
						"name": "timestamp",
						"type": "uint256"
					},
					{
						"internalType": "enum MedicalRecord.LogType",
						"name": "logType",
						"type": "uint8"
					},
					{
						"internalType": "string",
						"name": "performedBy",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "details",
						"type": "string"
					}
				],
				"internalType": "struct MedicalRecord.TransactionLog[]",
				"name": "",
				"type": "tuple[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_patientId",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_details",
				"type": "string"
			}
		],
		"name": "logAppointmentBooking",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_patientId",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_doctorId",
				"type": "string"
			}
		],
		"name": "logHistoryAccess",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_patientId",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_granteeId",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_accessLevel",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "_duration",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "_status",
				"type": "string"
			}
		],
		"name": "manageConsent",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "records",
		"outputs": [
			{
				"internalType": "string",
				"name": "doctorName",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "disease",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "cid",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "transactionLogs",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "timestamp",
				"type": "uint256"
			},
			{
				"internalType": "enum MedicalRecord.LogType",
				"name": "logType",
				"type": "uint8"
			},
			{
				"internalType": "string",
				"name": "performedBy",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "details",
				"type": "string"
			}
		],
		"stateMutability": "view",
		"type": "function"
	}
];
const contractAddress = '0xd5bCe5743DB9363f386eaD45a96917b6751eF0cA'; // The new address after deployment
const contract = new web3.eth.Contract(contractABI, contractAddress);

// --- [NEW] CONTRACT: UserRegistry ---
// !! PASTE THE ABI from your compiled UserRegistry.sol !!
const userRegistryABI = [
	{
		"inputs": [],
		"stateMutability": "nonpayable",
		"type": "constructor"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "doctorId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "name",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "email",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "hospitalName",
				"type": "string"
			}
		],
		"name": "DoctorRegistered",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "doctorId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "status",
				"type": "string"
			}
		],
		"name": "DoctorStatusUpdated",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "hospitalId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "hospitalName",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "email",
				"type": "string"
			}
		],
		"name": "HospitalRegistered",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "patientId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "name",
				"type": "string"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "email",
				"type": "string"
			}
		],
		"name": "PatientRegistered",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "name",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "password",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "contact_number",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "specialization",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "availability_status",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "hospital_name",
				"type": "string"
			}
		],
		"name": "registerDoctor",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "hospital_name",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "password",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "phone",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_hospitalAddress",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "num_beds",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "specialties",
				"type": "string"
			}
		],
		"name": "registerHospital",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "name",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "password",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "contact_number",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "_patientAddress",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "gender",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "dob",
				"type": "string"
			}
		],
		"name": "registerPatient",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "_doctorId",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "_status",
				"type": "string"
			}
		],
		"name": "verifyDoctor",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "allDoctorIds",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "allHospitalIds",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			}
		],
		"name": "doctorEmailToId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "doctors",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "doctor_id",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "name",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "password",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "contact_number",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "specialization",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "availability_status",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "hospital_name",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "verification_status",
				"type": "string"
			},
			{
				"internalType": "bool",
				"name": "isValue",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "getAllHospitalIds",
		"outputs": [
			{
				"internalType": "uint256[]",
				"name": "",
				"type": "uint256[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			}
		],
		"name": "getDoctorByEmail",
		"outputs": [
			{
				"components": [
					{
						"internalType": "uint256",
						"name": "doctor_id",
						"type": "uint256"
					},
					{
						"internalType": "string",
						"name": "name",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "email",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "password",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "contact_number",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "specialization",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "availability_status",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "hospital_name",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "verification_status",
						"type": "string"
					},
					{
						"internalType": "bool",
						"name": "isValue",
						"type": "bool"
					}
				],
				"internalType": "struct UserRegistry.Doctor",
				"name": "",
				"type": "tuple"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "_hospitalName",
				"type": "string"
			}
		],
		"name": "getDoctorsForHospital",
		"outputs": [
			{
				"internalType": "uint256[]",
				"name": "",
				"type": "uint256[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			}
		],
		"name": "getHospitalByEmail",
		"outputs": [
			{
				"components": [
					{
						"internalType": "uint256",
						"name": "id",
						"type": "uint256"
					},
					{
						"internalType": "string",
						"name": "hospital_name",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "email",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "password",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "phone",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "hospitalAddress",
						"type": "string"
					},
					{
						"internalType": "uint256",
						"name": "num_beds",
						"type": "uint256"
					},
					{
						"internalType": "string",
						"name": "specialties",
						"type": "string"
					},
					{
						"internalType": "bool",
						"name": "isValue",
						"type": "bool"
					}
				],
				"internalType": "struct UserRegistry.Hospital",
				"name": "",
				"type": "tuple"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "name",
				"type": "string"
			}
		],
		"name": "getHospitalByName",
		"outputs": [
			{
				"components": [
					{
						"internalType": "uint256",
						"name": "id",
						"type": "uint256"
					},
					{
						"internalType": "string",
						"name": "hospital_name",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "email",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "password",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "phone",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "hospitalAddress",
						"type": "string"
					},
					{
						"internalType": "uint256",
						"name": "num_beds",
						"type": "uint256"
					},
					{
						"internalType": "string",
						"name": "specialties",
						"type": "string"
					},
					{
						"internalType": "bool",
						"name": "isValue",
						"type": "bool"
					}
				],
				"internalType": "struct UserRegistry.Hospital",
				"name": "",
				"type": "tuple"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "name",
				"type": "string"
			}
		],
		"name": "getPatientByName",
		"outputs": [
			{
				"components": [
					{
						"internalType": "uint256",
						"name": "patient_id",
						"type": "uint256"
					},
					{
						"internalType": "string",
						"name": "name",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "email",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "password",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "contact_number",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "patientAddress",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "gender",
						"type": "string"
					},
					{
						"internalType": "string",
						"name": "dob",
						"type": "string"
					},
					{
						"internalType": "bool",
						"name": "isValue",
						"type": "bool"
					}
				],
				"internalType": "struct UserRegistry.Patient",
				"name": "",
				"type": "tuple"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			}
		],
		"name": "hospitalEmailToId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "hospitalNameToDoctorIds",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			}
		],
		"name": "hospitalNameToId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "hospitals",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "id",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "hospital_name",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "password",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "phone",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "hospitalAddress",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "num_beds",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "specialties",
				"type": "string"
			},
			{
				"internalType": "bool",
				"name": "isValue",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "nextDoctorId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "nextHospitalId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "nextPatientId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			}
		],
		"name": "patientEmailToId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "",
				"type": "string"
			}
		],
		"name": "patientNameToId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "patients",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "patient_id",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "name",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "email",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "password",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "contact_number",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "patientAddress",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "gender",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "dob",
				"type": "string"
			},
			{
				"internalType": "bool",
				"name": "isValue",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	}
];
// !! PASTE THE DEPLOYED ADDRESS for UserRegistry.sol !!
const userRegistryAddress = '0x64Eb8053fa4c92C912a60D653DC3d61C17b15BA9';
const contractUserRegistry = new web3.eth.Contract(userRegistryABI, userRegistryAddress);

// --- [NEW] CONTRACT: AppointmentManager ---
// !! PASTE THE ABI from your compiled AppointmentManager.sol !!
const appointmentManagerABI = [
	{
		"inputs": [],
		"stateMutability": "nonpayable",
		"type": "constructor"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "appointmentId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "patientId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "doctorId",
				"type": "uint256"
			}
		],
		"name": "AppointmentBooked",
		"type": "event"
	},
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": false,
				"internalType": "uint256",
				"name": "appointmentId",
				"type": "uint256"
			},
			{
				"indexed": false,
				"internalType": "string",
				"name": "status",
				"type": "string"
			}
		],
		"name": "AppointmentStatusUpdated",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "string",
				"name": "consulting_id",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "patient_id",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "doctor_id",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "appointment_time",
				"type": "string"
			}
		],
		"name": "bookAppointment",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "_appointmentId",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "_status",
				"type": "string"
			}
		],
		"name": "updateAppointmentStatus",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "allAppointmentIds",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "appointments",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "appointment_id",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "consulting_id",
				"type": "string"
			},
			{
				"internalType": "uint256",
				"name": "patient_id",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "doctor_id",
				"type": "uint256"
			},
			{
				"internalType": "string",
				"name": "appointment_time",
				"type": "string"
			},
			{
				"internalType": "string",
				"name": "status",
				"type": "string"
			},
			{
				"internalType": "bool",
				"name": "isValue",
				"type": "bool"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "doctorToAppointmentIds",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "getAllAppointmentIds",
		"outputs": [
			{
				"internalType": "uint256[]",
				"name": "",
				"type": "uint256[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "_doctorId",
				"type": "uint256"
			}
		],
		"name": "getAppointmentsForDoctor",
		"outputs": [
			{
				"internalType": "uint256[]",
				"name": "",
				"type": "uint256[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "_patientId",
				"type": "uint256"
			}
		],
		"name": "getAppointmentsForPatient",
		"outputs": [
			{
				"internalType": "uint256[]",
				"name": "",
				"type": "uint256[]"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [],
		"name": "nextAppointmentId",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	},
	{
		"inputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			},
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"name": "patientToAppointmentIds",
		"outputs": [
			{
				"internalType": "uint256",
				"name": "",
				"type": "uint256"
			}
		],
		"stateMutability": "view",
		"type": "function"
	}
];
//  !! PASTE THE DEPLOYED ADDRESS for AppointmentManager.sol !!
const appointmentManagerAddress = '0x96322Dd913DB1d8566139be652F5B93F1FF832cF';
const contractAppointmentManager = new web3.eth.Contract(appointmentManagerABI, appointmentManagerAddress);


// --- FILE UPLOAD & JWT SETUP ---
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir });
const JWT_SECRET = process.env.JWT_SECRET || 'a-very-secure-secret-key-for-jwt';

// --- AUTHENTICATION MIDDLEWARE ---
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token == null) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// ============================= //
// === AI INTEGRATION MODULE === //
// ============================= //

/**
 * A robust helper function to call the Gemini API using the official SDK.
 * @param {string} prompt The text prompt to send to the AI model.
 * @returns {Promise<string>} The text response from the AI model.
 */
async function callGeminiApi(prompt) {
    try {
        if (!process.env.GEMINI_API_KEY) {
            throw new Error("CRITICAL: GEMINI_API_KEY is not configured in the .env file.");
        }
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-preview-05-20" });
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("Error communicating with Gemini API:", error);
        // Check for specific authentication errors to provide a clearer message
        if (error.message.includes('API key not valid')) {
            throw new Error("The Gemini API key is invalid. Please check your .env file.");
        }
        throw new Error("Failed to get a valid response from the AI model.");
    }
}

// ======================= //
// === FRONTEND ROUTES === //
// ======================= //
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ================== //
// === API ROUTES === //
// ================== //

// --- AI-POWERED PRESCRIPTION ANALYSIS ROUTE ---
app.post('/api/ai/analyze-prescription/:patientId', authenticateToken, async (req, res) => {
    // Ensure the user is a doctor
    if (req.user.type !== 'doctor') {
        return res.status(403).json({ error: 'Forbidden: This action is restricted to doctors.' });
    }

    try {
        const { patientId } = req.params;
        const { draftPrescription } = req.body;

        // Step 1: Fetch patient's medical history from the blockchain
        const records = await contract.methods.getHistory(patientId).call({ from: senderAddress });
        let rawHistory = "No past medical history found for this patient.";

        if (records && records.length > 0) {
            const historyRecords = await Promise.all(records.map(async (rec) => {
                let data = '';
                try {
                    // Fetch prescription details from IPFS
                    const chunks = [];
                    for await (const chunk of ipfs.cat(rec.cid)) {
                        chunks.push(chunk);
                    }
                    data = Buffer.concat(chunks).toString('utf8');
                } catch (err) {
                    console.error(`IPFS fetch error for CID ${rec.cid}:`, err);
                    data = `[Content for CID ${rec.cid} could not be retrieved from IPFS]`;
                }
                return `- On ${new Date(parseInt(rec.timestamp.toString())).toLocaleDateString()}, Dr. ${rec.doctorName} diagnosed "${rec.disease}" and prescribed: "${data}".`;
            }));
            rawHistory = historyRecords.join('\n');
        }

        // Step 2: Generate a concise summary of the patient's history using the AI
        const summarizationPrompt = `
            You are a medical AI assistant. Your task is to summarize a patient's medical history. 
            Analyze the following unstructured medical records and provide a concise, categorized summary.
            Categories should include: Diagnosed Conditions, Prescribed Medications (with dosages if available), and Dates of Service.
            
            Medical History:
            ---
            ${rawHistory}
            ---
        `;
        const historySummary = await callGeminiApi(summarizationPrompt);
        
        // Step 3: Analyze the doctor's draft prescription against the summarized history
        const analysisPrompt = `
            You are a clinical decision support AI. Your role is to help a doctor write a safe and effective prescription.
            
            Here is the patient's summarized medical history:
            ---
            ${historySummary}
            ---
            
            Here is the doctor's current draft prescription for a new diagnosis:
            ---
            "${draftPrescription}"
            ---

            Based on the patient's history, please perform the following analysis:
            1.  **Potential Issues**: Identify any potential drug interactions, contraindications, or dosage concerns based on past medications or conditions.
            2.  **Suggested Modifications**: Recommend specific changes to the draft prescription to improve safety or efficacy. This could include different drugs, adjusted dosages, or additional monitoring instructions.
            3.  **Rewritten Prescription**: Provide a final, rewritten version of the prescription that incorporates your suggestions. If no changes are needed, state that the draft prescription appears appropriate.

            Present the output clearly under the headings: "Potential Issues", "Suggested Modifications", and "Rewritten Prescription".
            KEEP IT SHORT AS POSSIBLE 
        `;
        const prescriptionAnalysis = await callGeminiApi(analysisPrompt);
        
        // Step 4: Send the structured AI response back to the doctor's dashboard
        res.json({
            historySummary,
            prescriptionAnalysis,
        });

    } catch (e) {
        console.error("Error in /api/ai/analyze-prescription:", e);
        res.status(500).json({ error: 'An internal server error occurred during AI analysis. ' + e.message });
    }
});

// --- [NEW] AI ROUTE FOR FULL HISTORY SUMMARY (DOCTOR) ---
app.post('/api/ai/summarize-full-history', authenticateToken, async (req, res) => {
    if (req.user.type !== 'doctor') {
        return res.status(403).json({ error: 'Forbidden' });
    }
    try {
        const { fullHistory } = req.body;
        if (!fullHistory) {
            return res.status(400).json({ error: 'No history provided.' });
        }
        const prompt = `
            You are a medical AI assistant. Summarize the following complete medical history for a physician. 
            Focus on creating a high-level overview, identifying chronic conditions, major acute events, and recurring prescriptions.
            Keep it concise and well-structured.

            Medical History:
            ---
            ${fullHistory}
            ---
        `;
        const summary = await callGeminiApi(prompt);
        res.json({ summary });
    } catch (e) {
        console.error("Error in /api/ai/summarize-full-history:", e);
        res.status(500).json({ error: 'Failed to summarize history. ' + e.message });
    }
});

// --- [NEW] AI ROUTE FOR SINGLE PRESCRIPTION SUMMARY (PATIENT) ---
app.post('/api/ai/summarize-single-prescription', authenticateToken, async (req, res) => {
    // Accessible by patients
    if (req.user.type !== 'patient') {
         return res.status(403).json({ error: 'Forbidden' });
    }
    try {
        const { prescriptionText } = req.body;
        if (!prescriptionText) {
            return res.status(400).json({ error: 'No prescription text provided.' });
        }
        const prompt = `
            You are a helpful AI assistant. Explain the following medical prescription to a patient in simple, clear, and easy-to-understand terms.
            Do not provide medical advice, but explain what each part of the prescription means.
            Structure your explanation under these headings: "What it is for", "How to take it", and "Important notes".

            Prescription:
            ---
            ${prescriptionText}
            ---
        `;
        const summary = await callGeminiApi(prompt);
        res.json({ summary });
    } catch (e) {
        console.error("Error in /api/ai/summarize-single-prescription:", e);
        res.status(500).json({ error: 'Failed to summarize prescription. ' + e.message });
    }
});


// --- [UPDATED] AUTH ROUTES ---

// Helper function to estimate gas and send a transaction from the server's wallet
const sendTransaction = async (contractMethod) => {
    const estimatedGas = await contractMethod.estimateGas({ from: senderAddress });
    const gasPrice = await web3.eth.getGasPrice();
    // Using .send() because the private key was added to the wallet
    return contractMethod.send({
        from: senderAddress,
        gas: estimatedGas,
        gasPrice: gasPrice
    });
};

app.post('/api/patient/register', async (req, res) => {
    try {
        const { name, email, password, contact_number, address, gender, dob } = req.body;
        
        // Check if email exists
        const existingId = await contractUserRegistry.methods.patientEmailToId(email).call();
        // Note: Contract returns 0 if not found
        if (existingId > 0) {
            return res.status(409).json({ error: 'An account with this email already exists.' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Call contract to register
        const tx = contractUserRegistry.methods.registerPatient(
            name, email, hashedPassword, contact_number, address, gender, dob
        );
        const receipt = await sendTransaction(tx);
        
        // Get the new patient ID from the event
        const patientId = receipt.events.PatientRegistered.returnValues.patientId;
        
        res.status(201).json({ message: 'Patient registered successfully!', patientId: patientId });
    } catch (error) { 
        console.error('Patient registration error:', error);
        res.status(500).json({ error: 'Blockchain error during registration.' }); 
    }
});

app.post('/api/patient/login', async (req, res) => {
    try {
        const { name, password } = req.body;

        // Fetch patient by name from contract
        const patient = await contractUserRegistry.methods.getPatientByName(name).call();
        if (!patient.isValue) { // 'isValue' is the boolean flag in the struct
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, patient.password);
        if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });
        
        const token = jwt.sign({ id: patient.patient_id, type: 'patient', name: patient.name }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ token });
    } catch (error) { 
        console.error('Patient login error:', error);
        res.status(500).json({ error: 'Server error during login.' }); 
    }
});

app.post('/api/doctor/register', async (req, res) => {
    try {
        const { name, email, password, contact_number, specialization, availability_status, hospital_name } = req.body;
        
        // Check if email exists
        const existingId = await contractUserRegistry.methods.doctorEmailToId(email).call();
        if (existingId > 0) {
            return res.status(409).json({ error: 'A doctor with this email already exists.' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Call contract
        const tx = contractUserRegistry.methods.registerDoctor(
            name, email, hashedPassword, contact_number, specialization, availability_status, hospital_name
        );
        const receipt = await sendTransaction(tx);
        const doctorId = receipt.events.DoctorRegistered.returnValues.doctorId;

        res.status(201).json({ message: 'Doctor registered successfully! Your registration is pending approval from the hospital.', doctorId: doctorId });
    } catch (error) {
        console.error('Doctor registration error:', error);
        res.status(500).json({ error: 'Blockchain error during doctor registration.' });
    }
});

app.post('/api/doctor/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Fetch doctor by email from contract
        const doctor = await contractUserRegistry.methods.getDoctorByEmail(email).call();
        if (!doctor.isValue) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const isMatch = await bcrypt.compare(password, doctor.password);
        if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });

        if (doctor.verification_status === 'Pending') {
            return res.status(403).json({ error: 'Your account is pending approval by the hospital.' });
        }
        if (doctor.verification_status === 'Rejected') {
            return res.status(403).json({ error: 'Your registration has been rejected. Please contact the hospital.' });
        }

        const token = jwt.sign({ id: doctor.doctor_id, type: 'doctor', name: doctor.name, hospital_name: doctor.hospital_name }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ token });
    } catch (error) { 
        console.error('Doctor login error:', error);
        res.status(500).json({ error: 'Server error during login.' }); 
    }
});

app.post('/api/hospital/register', async (req, res) => {
    try {
        const { hospital_name, email, password, phone, address, num_beds, specialties } = req.body;
        
        // Check if email exists
        const existingId = await contractUserRegistry.methods.hospitalEmailToId(email).call();
        if (existingId > 0) {
            return res.status(409).json({ error: 'A hospital with this email already exists.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Call contract
        const tx = contractUserRegistry.methods.registerHospital(
            hospital_name, email, hashedPassword, phone, address, num_beds, specialties
        );
        const receipt = await sendTransaction(tx);
        const hospitalId = receipt.events.HospitalRegistered.returnValues.hospitalId;
        
        res.status(201).json({ message: 'Hospital registered successfully!', hospitalId: hospitalId });
    } catch (error) { 
        console.error('Hospital registration error:', error);
        res.status(500).json({ error: 'Blockchain error during hospital registration.' }); 
    }
});

app.post('/api/hospital/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Fetch hospital by email from contract
        const hospital = await contractUserRegistry.methods.getHospitalByEmail(email).call();
        if (!hospital.isValue) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const isMatch = await bcrypt.compare(password, hospital.password);
        if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });
        
        const token = jwt.sign({ id: hospital.id, type: 'hospital', name: hospital.hospital_name }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ token });
    } catch (error) { 
        console.error('Hospital login error:', error);
        res.status(500).json({ error: 'Server error during login.' }); 
    }
});

// --- [UPDATED] APPOINTMENT WORKFLOW ROUTES ---

app.get('/api/hospitals', authenticateToken, async (req, res) => {
    try {
        // 1. Get all hospital IDs
        const hospitalIds = await contractUserRegistry.methods.getAllHospitalIds().call();
        
        // 2. Fetch details for each ID
        const hospitalPromises = hospitalIds.map(id => 
            contractUserRegistry.methods.hospitals(id).call()
        );
        const hospitals = await Promise.all(hospitalPromises);

        // 3. Format for frontend
        const hospitalList = hospitals.map(h => ({
            id: h.id,
            hospital_name: h.hospital_name
        }));
        
        res.json(hospitalList);
    } catch (error) {
        console.error('Failed to fetch hospitals:', error);
        res.status(500).json({ error: 'Failed to fetch hospitals.' });
    }
});

app.get('/api/available-doctors', authenticateToken, async (req, res) => {
    try {
        const { hospital } = req.query; 
        if (!hospital) {
            return res.status(400).json({ error: 'Hospital name is required.' });
        }

        // 1. Get doctor IDs for the hospital
        const doctorIds = await contractUserRegistry.methods.getDoctorsForHospital(hospital).call();

        // 2. Fetch details for each doctor
        const doctorPromises = doctorIds.map(id => 
            contractUserRegistry.methods.doctors(id).call()
        );
        const doctors = await Promise.all(doctorPromises);

        // 3. Filter for available and approved
        const availableDoctors = doctors
            .filter(d => d.availability_status === 'Available' && d.verification_status === 'Approved')
            .map(d => ({
                doctor_id: d.doctor_id,
                name: d.name,
                specialization: d.specialization
            }));

        res.json(availableDoctors);
    } catch (error) { 
        console.error('Failed to fetch available doctors:', error);
        res.status(500).json({ error: 'Failed to fetch available doctors.' }); 
    }
});

app.get('/api/doctor-details/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Fetch doctor details from contract
        const doctor = await contractUserRegistry.methods.doctors(id).call();
        if (!doctor.isValue) {
            return res.status(404).json({ error: 'Doctor not found.' });
        }
        
        res.json({ name: doctor.name, specialization: doctor.specialization });
    } catch (error) {
        console.error('Failed to fetch doctor details:', error);
        res.status(500).json({ error: 'Failed to fetch doctor details.' });
    }
});

app.post('/api/appointments', authenticateToken, async (req, res) => {
    if (req.user.type !== 'patient') return res.status(403).json({ error: 'Forbidden' });
    try {
        const { doctor_id, appointment_time } = req.body;
        const patient_id = req.user.id;
        const consulting_id = crypto.randomBytes(4).toString('hex').toUpperCase();

        // Call contract to book appointment
        const tx = contractAppointmentManager.methods.bookAppointment(
            consulting_id,
            patient_id,
            doctor_id,
            appointment_time // Storing datetime string
        );
        await sendTransaction(tx);
        
        res.status(201).json({ message: 'Appointment booked successfully! Awaiting hospital approval.', consulting_id });
    } catch (error) { 
        console.error('Failed to book appointment:', error);
        res.status(500).json({ error: 'Failed to book appointment' }); 
    }
});

app.get('/api/my-patient-appointments', authenticateToken, async (req, res) => {
    if (req.user.type !== 'patient') return res.status(403).json({ error: 'Forbidden' });
    try {
        // 1. Get appointment IDs for the patient
        const apptIds = await contractAppointmentManager.methods.getAppointmentsForPatient(req.user.id).call();
        
        // 2. Fetch details for each appointment
        const apptPromises = apptIds.map(id => 
            contractAppointmentManager.methods.appointments(id).call()
        );
        const appointments = await Promise.all(apptPromises);

        // 3. Replicate JOIN: Get doctor name for each appointment
        const appointmentsWithDetails = await Promise.all(appointments.map(async app => {
            const doctor = await contractUserRegistry.methods.doctors(app.doctor_id).call();
            return {
                appointment_id: app.appointment_id,
                appointment_time: app.appointment_time,
                status: app.status,
                doctor_name: doctor.name
            };
        }));
        
        res.json(appointmentsWithDetails.reverse()); // Show newest first
    } catch (error) { 
        console.error('Failed to fetch patient appointments:', error);
        res.status(500).json({ error: 'Failed to fetch your appointments' }); 
    }
});

app.get('/api/all-appointments', authenticateToken, async (req, res) => {
    if (req.user.type !== 'hospital') return res.status(403).json({ error: 'Forbidden' });
    try {
        const hospitalName = req.user.name; 
        
        // 1. Get ALL appointment IDs
        const allApptIds = await contractAppointmentManager.methods.getAllAppointmentIds().call();

        // 2. Fetch details for ALL appointments
        const apptPromises = allApptIds.map(id => 
            contractAppointmentManager.methods.appointments(id).call()
        );
        const allAppointments = await Promise.all(apptPromises);

        // 3. Replicate JOINs: Get patient, doctor, and check doctor's hospital
        const appointmentsWithDetails = await Promise.all(allAppointments.map(async app => {
            const patient = await contractUserRegistry.methods.patients(app.patient_id).call();
            const doctor = await contractUserRegistry.methods.doctors(app.doctor_id).call();
            return {
                ...app, // contains appointment_id, status, etc.
                patient_name: patient.name,
                doctor_name: doctor.name,
                hospital_name: doctor.hospital_name // For filtering
            };
        }));

        // 4. Filter for this hospital
        const hospitalAppointments = appointmentsWithDetails.filter(
            app => app.hospital_name === hospitalName
        );

        res.json(hospitalAppointments.reverse()); // Show newest first
    } catch (error) { 
        console.error('Failed to fetch all appointments:', error);
        res.status(500).json({ error: 'Failed to fetch appointments.' }); 
    }
});

app.put('/api/appointments/:id/status', authenticateToken, async (req, res) => {
    if (req.user.type !== 'hospital') return res.status(403).json({ error: 'Forbidden' });
    try {
        const { status } = req.body;
        const { id } = req.params;
        
        // Call contract to update status
        const tx = contractAppointmentManager.methods.updateAppointmentStatus(id, status);
        await sendTransaction(tx);
        
        res.json({ message: `Appointment ${id} has been ${status}.` });
    } catch (error) { 
        console.error('Failed to update appointment status:', error);
        res.status(500).json({ error: 'Failed to update appointment status.' }); 
    }
});

// --- [UPDATED] DOCTOR MANAGEMENT ROUTES (FOR HOSPITAL) ---

app.get('/api/pending-doctors', authenticateToken, async (req, res) => {
    if (req.user.type !== 'hospital') return res.status(403).json({ error: 'Forbidden' });
    try {
        const hospitalName = req.user.name;
        
        // 1. Get doctor IDs for this hospital
        const doctorIds = await contractUserRegistry.methods.getDoctorsForHospital(hospitalName).call();
        
        // 2. Fetch details for each doctor
        const doctorPromises = doctorIds.map(id => 
            contractUserRegistry.methods.doctors(id).call()
        );
        const doctors = await Promise.all(doctorPromises);

        // 3. Filter for 'Pending'
        const pendingDoctors = doctors
            .filter(d => d.verification_status === 'Pending')
            .map(d => ({
                doctor_id: d.doctor_id,
                name: d.name,
                specialization: d.specialization,
                email: d.email,
                contact_number: d.contact_number
            }));

        res.json(pendingDoctors);
    } catch (error) {
        console.error('Failed to fetch pending doctors:', error);
        res.status(500).json({ error: 'Failed to fetch doctor requests.' });
    }
});

app.put('/api/doctors/:id/status', authenticateToken, async (req, res) => {
    if (req.user.type !== 'hospital') return res.status(403).json({ error: 'Forbidden' });
    try {
        const { status } = req.body; 
        const { id } = req.params;
        if (status !== 'Approved' && status !== 'Rejected') {
            return res.status(400).json({ error: 'Invalid status provided.' });
        }
        
        // Call contract to update doctor status
        const tx = contractUserRegistry.methods.verifyDoctor(id, status);
        await sendTransaction(tx);
        
        res.json({ message: `Doctor has been ${status}.` });
    } catch (error) {
        console.error('Failed to update doctor status:', error);
        res.status(500).json({ error: 'Failed to update doctor status.' });
    }
});

app.get('/api/my-appointments', authenticateToken, async (req, res) => {
    if (req.user.type !== 'doctor') return res.status(403).json({ error: 'Forbidden' });
    try {
        const doctorId = req.user.id;
        
        // 1. Get appointment IDs for the doctor
        const apptIds = await contractAppointmentManager.methods.getAppointmentsForDoctor(doctorId).call();
        
        // 2. Fetch details for each appointment
        const apptPromises = apptIds.map(id => 
            contractAppointmentManager.methods.appointments(id).call()
        );
        const appointments = await Promise.all(apptPromises);
        
        // 3. Filter for 'Approved'
        const approvedAppointments = appointments.filter(app => app.status === 'Approved');
        
        // 4. Replicate JOIN: Get patient details for each approved appointment
        const appointmentsWithDetails = await Promise.all(approvedAppointments.map(async app => {
            const patient = await contractUserRegistry.methods.patients(app.patient_id).call();
            return {
                appointment_id: app.appointment_id,
                consulting_id: app.consulting_id,
                appointment_time: app.appointment_time,
                patient_id: patient.patient_id,
                patient_name: patient.name,
                gender: patient.gender,
                contact_number: patient.contact_number
            };
        }));
        
        res.json(appointmentsWithDetails.sort((a, b) => new Date(a.appointment_time) - new Date(b.appointment_time))); // Sort by time
    } catch (error) { 
        console.error('Failed to fetch doctor appointments:', error);
        res.status(500).json({ error: 'Failed to fetch your appointments.' }); 
    }
});


// --- DECENTRALIZED MEDICAL RECORD & CONSENT ROUTES (UNCHANGED) ---
// These routes were already using the blockchain and are not modified.

app.get('/api/my-prescriptions', authenticateToken, async (req, res) => {
    if (req.user.type !== 'patient') return res.status(403).json({ error: 'Forbidden' });
    try {
        const patientId = req.user.id.toString();
        const records = await contract.methods.getHistory(patientId).call({ from: senderAddress });
        if (!records || records.length === 0) {
            return res.json([]); 
        }
        const results = await Promise.all(records.map(async rec => {
            let data = '';
            try {
                const chunks = [];
                for await (const chunk of ipfs.cat(rec.cid)) { chunks.push(chunk); }
                data = Buffer.concat(chunks).toString('utf8');
            } catch (err) {
                console.error(`IPFS fetch error for CID ${rec.cid}:`, err);
                data = '[Error: Could not retrieve prescription content from IPFS.]';
            }
            return {
                doctorName: rec.doctorName,
                disease: rec.disease,
                timestamp: rec.timestamp.toString(),
                data: data,
            };
        }));
        res.json(results.reverse());
    } catch (e) {
        console.error("API Error in /api/my-prescriptions:", e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/prescription', authenticateToken, upload.single('file'), async (req, res) => {
    if (req.user.type !== 'doctor') return res.status(403).json({ error: 'Forbidden' });
    try {
        let prescriptionData;
        if (req.file) {
            prescriptionData = fs.readFileSync(req.file.path);
            fs.unlinkSync(req.file.path);
        } else if (req.body.text) {
            prescriptionData = Buffer.from(req.body.text);
        } else {
            return res.status(400).json({ error: "No prescription data (text or file) provided" });
        }
        const ipfsResult = await ipfs.add(prescriptionData);
        const cid = ipfsResult.cid.toString();
        const { patientId, disease } = req.body;
        const doctorName = req.user.name;
        const timestamp = Date.now();
        
        // Using the original MedicalRecord contract
        const prescriptionMethod = contract.methods.addPrescription(String(patientId), doctorName, disease, cid, timestamp);
        // Estimate and send with the server's private key
        const estimatedGas = await prescriptionMethod.estimateGas({ from: senderAddress });
        const gasPrice = await web3.eth.getGasPrice();
        const tx = {
            from: senderAddress,
            to: contractAddress,
            gas: estimatedGas,
            gasPrice: gasPrice,
            data: prescriptionMethod.encodeABI()
        };
        const signed = await web3.eth.accounts.signTransaction(tx, privateKey);
        const receipt = await web3.eth.sendSignedTransaction(signed.rawTransaction);
        
        res.json({ success: true, cid: cid, transactionHash: receipt.transactionHash });
    } catch (e) { 
        console.error("API Error in /api/prescription:", e);
        res.status(500).json({ error: e.message }); 
    }
});

app.post('/api/consent', authenticateToken, async (req, res) => {
    if (req.user.type !== 'patient') return res.status(403).json({ error: 'Forbidden' });
    try {
        const { granteeId, accessLevel, duration, status } = req.body;
        const patientId = req.user.id.toString();
        
        // Using the original MedicalRecord contract
        const consentMethod = contract.methods.manageConsent(patientId, granteeId, accessLevel, duration, status);
        // Estimate and send with the server's private key
        const estimatedGas = await consentMethod.estimateGas({ from: senderAddress });
        const gasPrice = await web3.eth.getGasPrice();
        const tx = {
            from: senderAddress,
            to: contractAddress,
            gas: estimatedGas,
            gasPrice: gasPrice,
            data: consentMethod.encodeABI()
        };
        const signed = await web3.eth.accounts.signTransaction(tx, privateKey);
        const receipt = await web3.eth.sendSignedTransaction(signed.rawTransaction);
        
        res.json({ success: true, message: `Consent status set to ${status}.`, transactionHash: receipt.transactionHash });
    } catch(e) {
        console.error("API Error in /api/consent:", e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/consent-log', authenticateToken, async (req, res) => {
    if (req.user.type !== 'patient') return res.status(403).json({ error: 'Forbidden' });
    try {
        const patientId = req.user.id.toString();
        const log = await contract.methods.getConsentLog(patientId).call({ from: senderAddress });
        if (!log) {
            return res.json({ log: [] });
        }
        
        const serializableLog = log.map(entry => {
            return {
                granteeId: entry.granteeId,
                accessLevel: entry.accessLevel,
                duration: entry.duration.toString(),
                status: entry.status,
                timestamp: entry.timestamp.toString()
            };
        });
        res.json({ log: serializableLog });
    } catch(e) {
        console.error("API Error in /api/consent-log:", e);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/transaction-log', authenticateToken, async (req, res) => {
    if (req.user.type !== 'patient') return res.status(403).json({ error: 'Forbidden' });
    try {
        const patientId = req.user.id.toString();
        const log = await contract.methods.getTransactionLog(patientId).call({ from: senderAddress });
        if (!log) {
            return res.json({ log: [] });
        }
        const serializableLog = log.map(entry => {
            return {
                timestamp: entry.timestamp.toString(),
                logType: entry.logType.toString(), // Will be a number 0-3
                performedBy: entry.performedBy,
                details: entry.details
            };
        });
        res.json({ log: serializableLog });
    } catch(e) {
        console.error("API Error in /api/transaction-log:", e);
        res.status(500).json({ error: e.message });
    }
});


app.get('/api/history/:patientId', authenticateToken, async (req, res) => {
    if (req.user.type !== 'doctor') return res.status(403).json({ error: 'Forbidden: Only doctors can view patient history.' });
    
    try {
        const patientId = req.params.patientId;
        const requesterId = req.user.id.toString(); 
        const doctorName = req.user.name;
        
        const consentLog = await contract.methods.getConsentLog(patientId).call({ from: senderAddress });
        
        let hasValidConsent = false;
        if (consentLog) {
            for (let i = consentLog.length - 1; i >= 0; i--) {
                const consent = consentLog[i];
                if (consent.granteeId === requesterId) {
                    if (consent.status === 'Granted') {
                        const consentTimestamp = parseInt(consent.timestamp.toString());
                        const duration = parseInt(consent.duration.toString());
                        const nowInSeconds = Math.floor(Date.now() / 1000);
                        if ((consentTimestamp + duration) > nowInSeconds) {
                            hasValidConsent = true;
                        }
                    }
                    break; // Found the most recent consent for this doctor
                }
            }
        }
        
        if (!hasValidConsent) {
            return res.status(403).json({ error: 'Access Denied. Patient consent is required or has expired.' });
        }
        
        // Log the access
        const logAccessMethod = contract.methods.logHistoryAccess(patientId, doctorName);
        const estimatedGas = await logAccessMethod.estimateGas({ from: senderAddress });
        const gasPrice = await web3.eth.getGasPrice();
        const tx = {
            from: senderAddress,
            to: contractAddress,
            gas: estimatedGas,
            gasPrice: gasPrice,
            data: logAccessMethod.encodeABI()
        };
        const signed = await web3.eth.accounts.signTransaction(tx, privateKey);
        await web3.eth.sendSignedTransaction(signed.rawTransaction);
        
        // Fetch the history
        const records = await contract.methods.getHistory(patientId).call({ from: senderAddress });
        if (!records || records.length === 0) return res.json({ history: [] });

        const results = await Promise.all(records.map(async rec => {
            let data = '';
            try {
                const chunks = [];
                for await (const chunk of ipfs.cat(rec.cid)) { chunks.push(chunk); }
                data = Buffer.concat(chunks).toString('utf8');
            } catch (err) {
                data = '[Error: Content not found on IPFS or content is a file]';
            }
            return {
                doctorName: rec.doctorName, disease: rec.disease, cid: rec.cid,
                timestamp: rec.timestamp.toString(), data,
            };
        }));
        res.json({ history: results });
    } catch (e) {
        console.error("API Error in /api/history:", e);
        res.status(500).json({ error: e.message });
    }
});


// ====================== //
// === SERVER STARTUP === //
// ====================== //
const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        // Dynamically import ipfs-http-client
        const { create } = await import('ipfs-http-client');
        ipfs = create({ host: 'localhost', port: '5001', protocol: 'http' });
        console.log('IPFS client initialized successfully.');
        
        app.listen(PORT, () => {
            console.log(`Server is running. Open http://localhost:${PORT} in your browser.`);
        });
    } catch (error) {
        console.error('Failed to start the server:', error);
        console.error('This often happens if the IPFS daemon is not running.');
        console.error('Please run "ipfs daemon" in a separate terminal and restart the server.');
        process.exit(1);
    }
};

startServer();
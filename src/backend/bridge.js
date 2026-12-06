'use strict';

const { validateRecord, scaleCoordinate, mapSeverityToChain } = require('./helpers');

/**
 * Start the Firebase → Ethereum bridge.
 * Subscribes to child_added events on the canonical 'potholes' path
 * and submits valid records to the smart contract.
 *
 * @param {object} db - Firebase Admin SDK database instance
 * @param {object} contract - ethers.js Contract instance
 */
function startBridge(db, contract) {
  const ref = db.ref('potholes'); // canonical lowercase path

  ref.on('child_added', async (snapshot) => {
    const key = snapshot.key;
    const record = snapshot.val();

    // Already relayed on a previous run? (child_added replays ALL existing
    // children on every restart, which would otherwise re-submit them.)
    if (record && record.txHash) return;

    const validation = validateRecord(record);
    if (!validation.valid) {
      console.warn(JSON.stringify({
        event: 'validation_failed',
        key,
        reason: validation.reason
      }));
      return;
    }

    const latInt  = scaleCoordinate(record.latitude);
    const lonInt  = scaleCoordinate(record.longitude);
    const chainSev = mapSeverityToChain(record.severity);

    console.log(JSON.stringify({
      event: 'submitting',
      key,
      severity: record.severity
    }));

    try {
      const tx = await contract.reportPothole(latInt, lonInt, chainSev);
      const receipt = await tx.wait();
      console.log(JSON.stringify({
        event: 'confirmed',
        key,
        hash: tx.hash,
        block: receipt.blockNumber
      }));
      // Mark the record as relayed so a restart does not submit it again.
      if (snapshot.ref && typeof snapshot.ref.update === 'function') {
        try { await snapshot.ref.update({ txHash: tx.hash, onChain: true }); }
        catch (e) { console.warn(JSON.stringify({ event: 'writeback_failed', key, message: e.message })); }
      }
    } catch (err) {
      console.error(JSON.stringify({
        event: 'tx_error',
        key,
        message: err.message
      }));
      // Do not rethrow — bridge must continue processing subsequent records
    }
  });
}

module.exports = { startBridge };

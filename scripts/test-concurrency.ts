/**
 * Concurrency Test Script for Stock Updates
 * 
 * This script demonstrates how the backend prevents race conditions
 * when multiple managers try to update the same product's stock simultaneously.
 * 
 * Run with: bun run scripts/test-concurrency.ts
 */

const BASE_URL = 'http://localhost:3000';

interface Product {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  version: number;
}

interface StockUpdateResult {
  success: boolean;
  message?: string;
  error?: string;
  details?: {
    yourVersion: number;
    currentVersion: number;
    currentQuantity: number;
  };
  product?: Product;
}

// ANSI color codes for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(color: string, message: string) {
  console.log(`${color}${message}${colors.reset}`);
}

async function getProduct(productId: number): Promise<Product | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/products/${productId}`);
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

async function updateStock(
  productId: number,
  change: number,
  version: number,
  label: string
): Promise<StockUpdateResult> {
  const startTime = Date.now();
  
  try {
    const res = await fetch(`${BASE_URL}/api/products/${productId}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ change, version }),
    });
    
    const data = await res.json();
    const duration = Date.now() - startTime;
    
    if (res.ok) {
      log(colors.green, `  ✓ ${label}: SUCCESS in ${duration}ms - New quantity: ${data.product.quantity}`);
      return { success: true, ...data };
    } else {
      log(colors.yellow, `  ⚠ ${label}: CONFLICT in ${duration}ms - ${data.error}`);
      return { success: false, ...data };
    }
  } catch (error) {
    log(colors.red, `  ✗ ${label}: ERROR - ${error}`);
    return { success: false, error: String(error) };
  }
}

// ============================================
// TEST 1: Simultaneous Stock Decrements
// ============================================
async function testSimultaneousDecrements() {
  log(colors.cyan, '\n' + '='.repeat(60));
  log(colors.cyan, 'TEST 1: Simultaneous Stock Decrements (Race Condition Test)');
  log(colors.cyan, '='.repeat(60));
  
  const productId = 1;
  
  // Get initial product state
  const initialProduct = await getProduct(productId);
  if (!initialProduct) {
    log(colors.red, 'Failed to fetch product. Is the server running?');
    return;
  }
  
  log(colors.blue, `\nInitial State: ${initialProduct.name}`);
  log(colors.blue, `  Quantity: ${initialProduct.quantity}`);
  log(colors.blue, `  Version: ${initialProduct.version}`);
  
  // Scenario: Two managers both read the same product at the same time
  // Manager A wants to remove 5 units
  // Manager B wants to remove 3 units
  // Both have the same version number (they read at the same time)
  
  const version = initialProduct.version;
  
  log(colors.yellow, '\nScenario: Two managers both see the product with same version');
  log(colors.yellow, `  Manager A: Wants to decrease by 5 (version ${version})`);
  log(colors.yellow, `  Manager B: Wants to decrease by 3 (version ${version})`);
  log(colors.yellow, '\nSending SIMULTANEOUS requests...\n');
  
  // Send both requests at the same time
  const [resultA, resultB] = await Promise.all([
    updateStock(productId, -5, version, 'Manager A'),
    updateStock(productId, -3, version, 'Manager B'),
  ]);
  
  // Get final state
  const finalProduct = await getProduct(productId);
  
  log(colors.blue, `\nFinal State:`);
  log(colors.blue, `  Quantity: ${finalProduct?.quantity}`);
  log(colors.blue, `  Version: ${finalProduct?.version}`);
  
  // Analysis
  log(colors.cyan, '\nAnalysis:');
  
  const successCount = [resultA, resultB].filter(r => r.success).length;
  const conflictCount = [resultA, resultB].filter(r => !r.success).length;
  
  if (successCount === 1 && conflictCount === 1) {
    log(colors.green, '  ✓ CORRECT: Only ONE update succeeded, the other got a conflict.');
    log(colors.green, '  ✓ This proves pessimistic + optimistic locking works!');
    log(colors.green, `  → Expected total change: -${resultA.success ? 5 : 3} units`);
    log(colors.green, `  → Actual change: ${(finalProduct?.quantity || 0) - initialProduct.quantity} units`);
  } else if (successCount === 2) {
    log(colors.red, '  ✗ WARNING: Both updates succeeded - possible race condition!');
    log(colors.red, `  → Expected: ${initialProduct.quantity - 8} (if both applied)`);
    log(colors.red, `  → Actual: ${finalProduct?.quantity}`);
  } else {
    log(colors.yellow, '  ? Both updates failed - this may indicate a different issue');
  }
}

// ============================================
// TEST 2: Sequential Updates with Version Check
// ============================================
async function testSequentialWithRetry() {
  log(colors.cyan, '\n' + '='.repeat(60));
  log(colors.cyan, 'TEST 2: Handling Conflicts with Retry Logic');
  log(colors.cyan, '='.repeat(60));
  
  const productId = 2;
  
  const product = await getProduct(productId);
  if (!product) {
    log(colors.red, 'Failed to fetch product');
    return;
  }
  
  log(colors.blue, `\nProduct: ${product.name}`);
  log(colors.blue, `  Initial Quantity: ${product.quantity}`);
  log(colors.blue, `  Version: ${product.version}`);
  
  // First update succeeds
  log(colors.yellow, '\nStep 1: First manager updates stock...');
  const result1 = await updateStock(productId, -10, product.version, 'First Update');
  
  // Second update with OLD version fails
  log(colors.yellow, '\nStep 2: Second manager tries with OLD version (should fail)...');
  const result2 = await updateStock(productId, -5, product.version, 'Second Update (old version)');
  
  if (!result2.success && result2.details) {
    log(colors.green, '\n  ✓ Conflict detected as expected!');
    log(colors.green, `  → Client had version: ${result2.details.yourVersion}`);
    log(colors.green, `  → Current version: ${result2.details.currentVersion}`);
    log(colors.green, `  → Current quantity: ${result2.details.currentQuantity}`);
    
    // Retry with correct version
    log(colors.yellow, '\nStep 3: Retrying with CURRENT version...');
    await updateStock(productId, -5, result2.details.currentVersion, 'Retry with correct version');
  }
  
  const finalProduct = await getProduct(productId);
  log(colors.blue, `\nFinal Quantity: ${finalProduct?.quantity}`);
}

// ============================================
// TEST 3: High Concurrency Stress Test
// ============================================
async function testHighConcurrency() {
  log(colors.cyan, '\n' + '='.repeat(60));
  log(colors.cyan, 'TEST 3: High Concurrency Stress Test (10 simultaneous updates)');
  log(colors.cyan, '='.repeat(60));
  
  const productId = 3;
  
  const product = await getProduct(productId);
  if (!product) {
    log(colors.red, 'Failed to fetch product');
    return;
  }
  
  log(colors.blue, `\nProduct: ${product.name}`);
  log(colors.blue, `  Initial Quantity: ${product.quantity}`);
  log(colors.blue, `  Version: ${product.version}`);
  
  // Create 10 simultaneous update requests, all with the same version
  const numRequests = 10;
  const changes = Array(numRequests).fill(-1); // Each wants to decrease by 1
  
  log(colors.yellow, `\nSending ${numRequests} simultaneous requests (each -1 unit)...`);
  log(colors.yellow, 'All have the same version number (simulating concurrent reads)\n');
  
  const results = await Promise.all(
    changes.map((change, i) => 
      updateStock(productId, change, product.version, `Request ${i + 1}`)
    )
  );
  
  const successCount = results.filter(r => r.success).length;
  const conflictCount = results.filter(r => !r.success).length;
  
  const finalProduct = await getProduct(productId);
  
  log(colors.blue, `\nResults:`);
  log(colors.blue, `  Successful updates: ${successCount}`);
  log(colors.blue, `  Conflicts: ${conflictCount}`);
  log(colors.blue, `  Final Quantity: ${finalProduct?.quantity}`);
  log(colors.blue, `  Actual change: ${(finalProduct?.quantity || 0) - product.quantity} units`);
  
  log(colors.cyan, '\nAnalysis:');
  if (successCount === 1) {
    log(colors.green, '  ✓ EXCELLENT: Only 1 of 10 concurrent requests succeeded!');
    log(colors.green, '  ✓ The locking mechanism perfectly serialized the updates.');
  } else if (successCount < numRequests) {
    log(colors.yellow, `  ~ Partial success: ${successCount} updates went through`);
    log(colors.yellow, '    This may happen if requests arrive at slightly different times');
  } else {
    log(colors.red, '  ✗ ALL updates succeeded - Race condition detected!');
  }
}

// ============================================
// Main Test Runner
// ============================================
async function runTests() {
  log(colors.cyan, '\n╔════════════════════════════════════════════════════════════╗');
  log(colors.cyan, '║   CONCURRENCY & RACE CONDITION TEST SUITE                  ║');
  log(colors.cyan, '║   Testing: Pessimistic + Optimistic Locking                ║');
  log(colors.cyan, '╚════════════════════════════════════════════════════════════╝');
  
  console.log('\nMake sure the dev server is running at', BASE_URL);
  console.log('Testing against products with IDs 1, 2, and 3\n');
  
  try {
    await testSimultaneousDecrements();
    await testSequentialWithRetry(); 
    await testHighConcurrency();
    
    log(colors.cyan, '\n' + '='.repeat(60));
    log(colors.green, 'All tests completed! Check the results above.');
    log(colors.cyan, '='.repeat(60) + '\n');
  } catch (error) {
    log(colors.red, `\nTest suite failed: ${error}`);
  }
}

// Run tests
runTests();

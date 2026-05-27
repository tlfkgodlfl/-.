/**
 * K-INSULATION: Gas Behavior & Thermal Conductivity Simulator
 * Physics Engine & Interface Control
 */

// 1. Gas Molecular Physical Profiles (Realistic Properties)
const GAS_PROFILES = {
  He: {
    name: 'Helium',
    mass: 4.00,       // g/mol
    diameter: 0.26,   // nm (Molecular diameter)
    k0: 0.152,        // W/m·K (Standard Thermal Conductivity at room temp)
    color: '#a5f3fc'  // Pastel Cyan
  },
  Air: {
    name: 'Air',
    mass: 28.97,      // g/mol
    diameter: 0.37,   // nm
    k0: 0.026,        // W/m·K
    color: '#e2e8f0'  // Pastel Gray-Blue
  },
  Ar: {
    name: 'Argon',
    mass: 39.95,      // g/mol
    diameter: 0.34,   // nm
    k0: 0.018,        // W/m·K
    color: '#cbd5e1'  // Slate Gray
  },
  Xe: {
    name: 'Xenon',
    mass: 131.29,     // g/mol
    diameter: 0.41,   // nm
    k0: 0.0056,       // W/m·K
    color: '#94a3b8'  // Muted Dark Slate
  }
};

// Constant Configuration
const R = 8.314; // Gas Constant
const KB = 1.38e-23; // Boltzmann Constant
const P_STANDARD = 101325; // Pa (1 atm)

class SimulationChamber {
  constructor(canvasId, gasSelectId, cellSliderId, tempSliderId, metrics) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    
    // UI Elements
    this.gasSelectContainer = document.getElementById(gasSelectId);
    this.cellSlider = document.getElementById(cellSliderId);
    this.tempSlider = document.getElementById(tempSliderId);
    this.metrics = metrics;

    // Simulation States
    this.gasType = this.gasSelectContainer.querySelector('.chip.active').dataset.gas;
    this.cellSize = parseFloat(this.cellSlider.value); // nm
    this.hotWallTemp = parseFloat(this.tempSlider.value); // °C
    this.coldWallTemp = 15; // Fixed cold wall temp (°C)

    this.particles = [];
    this.particleCount = 45;

    // Resize Handler
    this.resizeCanvas();
    this.initParticles();
    this.registerEvents();
  }

  resizeCanvas() {
    // Retain internal high resolution for clean rendering
    this.width = this.canvas.parentElement.clientWidth;
    this.height = 240;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  initParticles() {
    this.particles = [];
    const profile = GAS_PROFILES[this.gasType];
    
    // Greatly exaggerated velocity divider based on molecular weight to feel the massive physical gap
    // Helium (M=4) will fly dynamically, Xenon (M=131) will crawl ponderously.
    const baseSpeed = 4.5 / Math.sqrt(profile.mass); // Highly contrasting mass factor (He: ~2.25 vs Xe: ~0.39)
    const tempFactor = 0.4 + (this.hotWallTemp / 100) * 2.2; 
    const speedScale = baseSpeed * tempFactor;

    for (let i = 0; i < this.particleCount; i++) {
      // Map horizontal boundary based on Cell Size ratio
      const maxSimWidth = this.getSimBoundaryX();
      
      const angle = Math.random() * Math.PI * 2;
      
      // Exaggerated visual radius ratio (Helium: tiny dots, Xenon: heavy heavy spheres)
      const visualRadius = Math.max(3, profile.diameter * 10);

      this.particles.push({
        x: 40 + Math.random() * (maxSimWidth - 80),
        y: 20 + Math.random() * (this.height - 40),
        vx: Math.cos(angle) * speedScale,
        vy: Math.sin(angle) * speedScale,
        radius: visualRadius,
        mass: profile.mass
      });
    }
  }

  getSimBoundaryX() {
    // Dynamic boundary mapping: Cell size 50nm -> 150px wide, Cell size 500nm -> full width
    const minSize = 50;
    const maxSize = 500;
    const minWidth = 120;
    const maxWidth = this.width;

    const ratio = (this.cellSize - minSize) / (maxSize - minSize);
    return minWidth + ratio * (maxWidth - minWidth);
  }

  registerEvents() {
    // Gas selection chip change
    this.gasSelectContainer.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      
      this.gasSelectContainer.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      this.gasType = chip.dataset.gas;
      this.initParticles();
      this.updateCalculations();
    });

    // Cell size slider update
    this.cellSlider.addEventListener('input', (e) => {
      this.cellSize = parseFloat(e.target.value);
      document.getElementById(`val-cell-${this.canvasIdSuffix()}`).textContent = `${this.cellSize}nm`;
      this.updateCalculations();
    });

    // Temperature slider update
    this.tempSlider.addEventListener('input', (e) => {
      this.hotWallTemp = parseFloat(e.target.value);
      document.getElementById(`val-temp-${this.canvasIdSuffix()}`).textContent = `${this.hotWallTemp}°C`;
      this.updateCalculations();
    });

    window.addEventListener('resize', () => {
      this.resizeCanvas();
    });
  }

  canvasIdSuffix() {
    return this.canvas.id === 'canvas-a' ? 'a' : 'b';
  }

  updateCalculations() {
    const profile = GAS_PROFILES[this.gasType];
    const suffix = this.canvasIdSuffix();

    // Real physics computation (RMS Speed v_rms = sqrt(3RT / M))
    const avgTempK = ((this.hotWallTemp + this.coldWallTemp) / 2) + 273.15;
    const vRms = Math.sqrt((3 * R * avgTempK) / (profile.mass / 1000));

    // Exaggerated speed update scale for dynamic interaction
    const baseSpeed = 4.5 / Math.sqrt(profile.mass);
    const tempFactor = 0.4 + (this.hotWallTemp / 100) * 2.2; 
    const speedScale = baseSpeed * tempFactor;

    this.particles.forEach(p => {
      const currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (currentSpeed > 0) {
        p.vx = (p.vx / currentSpeed) * speedScale;
        p.vy = (p.vy / currentSpeed) * speedScale;
      }
      
      // Update visual radius dynamically during gas switches
      p.radius = Math.max(3, profile.diameter * 10);
    });

    // 2. Mean Free Path
    const d_meters = profile.diameter * 1e-9;
    const lambda = (KB * avgTempK) / (Math.sqrt(2) * Math.PI * d_meters * d_meters * P_STANDARD);
    const lambda_nm = lambda * 1e9;

    // 3. Knudsen Number (Kn = lambda / L)
    const kn = lambda_nm / this.cellSize;

    // 4. Heat transfer calculation under Knudsen effect
    const beta = 1.5;
    const thermalConductivity = profile.k0 / (1 + 2 * beta * kn);

    // Update UI Stats
    document.getElementById(`metric-m-${suffix}`).textContent = `${profile.mass.toFixed(2)} g/mol`;
    document.getElementById(`metric-v-${suffix}`).textContent = `${Math.round(vRms).toLocaleString()} m/s`;
    document.getElementById(`metric-lambda-${suffix}`).textContent = `${Math.round(lambda_nm)} nm`;
    document.getElementById(`metric-kn-${suffix}`).textContent = kn.toFixed(2);
    document.getElementById(`metric-k-${suffix}`).textContent = `${thermalConductivity.toFixed(4)} W/m·K`;
  }

  updateAndRender() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    const boundaryX = this.getSimBoundaryX();
    const profile = GAS_PROFILES[this.gasType];

    // Render Dynamic Cell Wall Boundary
    this.ctx.fillStyle = '#fafafa';
    this.ctx.fillRect(0, 0, boundaryX, this.height);
    this.ctx.strokeStyle = '#ebebeb';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(0, 0, boundaryX, this.height);

    // Render Left Wall (HOT Side Heat Source Gradient Hint - Size and opacity dynamically expanded by Celsius value)
    const hotGradient = this.ctx.createLinearGradient(0, 0, 15 + (this.hotWallTemp / 100) * 35, 0);
    const hotAlpha = 0.1 + (this.hotWallTemp / 100) * 0.5; // Stronger glow for higher temperature
    hotGradient.addColorStop(0, `rgba(239, 68, 68, ${hotAlpha})`);
    hotGradient.addColorStop(1, 'rgba(239, 68, 68, 0)');
    this.ctx.fillStyle = hotGradient;
    this.ctx.fillRect(0, 0, 60 + (this.hotWallTemp / 100) * 40, this.height);

    // Render Right Wall (COLD Side Heat Sink Gradient Hint - Fixed Coolness)
    const coldGradient = this.ctx.createLinearGradient(boundaryX, 0, boundaryX - 25, 0);
    coldGradient.addColorStop(0, 'rgba(59, 130, 246, 0.2)');
    coldGradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
    this.ctx.fillStyle = coldGradient;
    this.ctx.fillRect(boundaryX - 45, 0, 45, this.height);

    // Update & Draw Particles
    this.particles.forEach(p => {
      // Basic movement step
      p.x += p.vx;
      p.y += p.vy;

      // Handle Left Boundary (HOT WALL) Collision
      if (p.x - p.radius < 0) {
        p.x = p.radius;
        p.vx = -p.vx;

        // Dynamic speed kick on hot wall collision
        const currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const heatBoost = 1.0 + (this.hotWallTemp / 100) * 0.5;
        const targetSpeed = currentSpeed * heatBoost;
        p.vx = (p.vx / currentSpeed) * targetSpeed;
        p.vy = (p.vy / currentSpeed) * targetSpeed;
      }

      // Handle Right Boundary (COLD WALL - Dynamic based on Cell Size)
      if (p.x + p.radius > boundaryX) {
        p.x = boundaryX - p.radius;
        p.vx = -p.vx;

        // Energy cooling speed reduction on cold wall
        const currentSpeed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        const targetSpeed = currentSpeed * 0.75;
        p.vx = (p.vx / currentSpeed) * targetSpeed;
        p.vy = (p.vy / currentSpeed) * targetSpeed;
      }

      // Handle Top & Bottom Wall Collisions
      if (p.y - p.radius < 0) {
        p.y = p.radius;
        p.vy = -p.vy;
      }
      if (p.y + p.radius > this.height) {
        p.y = this.height - p.radius;
        p.vy = -p.vy;
      }

      // Dynamic Particle Color Shift based on individual velocity scale
      // Faster particles display a warmer pastel hue (pastel coral-red), slower display cool pastel cyan/gray
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      const normalSpeed = 1.2 / Math.sqrt(p.mass) * 1.5;
      const ratio = Math.min(1, Math.max(0, (speed - 0.3) / (normalSpeed * 2.0))); // Normalized ratio
      
      // Interpolate between profile cold color and a warm pastel red (#fca5a5)
      const baseColor = profile.color;
      let particleColor = baseColor;
      if (ratio > 0.4) {
        // Blended styling to fit Kream grays/pastel tones
        particleColor = '#fecaca'; // Soft Pastel Red for hot/energetic particles
      } else if (ratio < 0.15) {
        particleColor = '#bfdbfe'; // Soft Pastel Blue for cold/sluggish particles
      }

      // Draw Particle
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = particleColor;
      this.ctx.strokeStyle = '#222222';
      this.ctx.lineWidth = 1.2;
      this.ctx.fill();
      this.ctx.stroke();
    });

    // Draw Boundary Partition Mask if width is restricted (to show solid outer insulation structure)
    if (boundaryX < this.width) {
      this.ctx.fillStyle = '#ffffff';
      this.ctx.fillRect(boundaryX, 0, this.width - boundaryX, this.height);
      
      this.ctx.strokeStyle = '#ebebeb';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.moveTo(boundaryX, 0);
      this.ctx.lineTo(boundaryX, this.height);
      this.ctx.stroke();

      this.ctx.fillStyle = '#787878';
      this.ctx.font = '700 11px var(--font-primary)';
      this.ctx.fillText('INSULATOR MATRIX', boundaryX + 15, this.height / 2);
    }
  }
}

// 2. Initialize Side-by-Side Dual Chambers
document.addEventListener('DOMContentLoaded', () => {
  const chamberA = new SimulationChamber(
    'canvas-a',
    'gas-select-a',
    'slider-cell-a',
    'slider-temp-a'
  );

  const chamberB = new SimulationChamber(
    'canvas-b',
    'gas-select-b',
    'slider-cell-b',
    'slider-temp-b'
  );

  // Inter-Chamber Coordinator: Calculates and updates Kream comparison banner
  function updateComparisonDisplay() {
    // Collect thermal conductivity (k) directly from calculations
    const kA = parseFloat(document.getElementById('metric-k-a').textContent);
    const kB = parseFloat(document.getElementById('metric-k-b').textContent);

    if (isNaN(kA) || isNaN(kB)) return;

    const bannerTextEl = document.getElementById('insulation-comparison-text');
    
    if (kA === kB) {
      bannerTextEl.innerHTML = `양쪽 챔버의 단열 성능이 동일합니다.`;
    } else if (kA > kB) {
      // Chamber B is more insulated (Lower k)
      const ratio = kA / kB;
      const pct = ((kA - kB) / kA) * 100;
      bannerTextEl.innerHTML = `CHAMBER B가 A 대비 단열 성능 <span class="highlight">${ratio.toFixed(1)}배</span> 우수 <span class="highlight">(${pct.toFixed(1)}% 열 손실 절감)</span>`;
    } else {
      // Chamber A is more insulated
      const ratio = kB / kA;
      const pct = ((kB - kA) / kB) * 100;
      bannerTextEl.innerHTML = `CHAMBER A가 B 대비 단열 성능 <span class="highlight">${ratio.toFixed(1)}배</span> 우수 <span class="highlight">(${pct.toFixed(1)}% 열 손실 절감)</span>`;
    }
  }

  // Hook calculation methods to trigger real-time comparison updates
  const originalUpdateA = chamberA.updateCalculations;
  chamberA.updateCalculations = function() {
    originalUpdateA.call(chamberA);
    updateComparisonDisplay();
  };

  const originalUpdateB = chamberB.updateCalculations;
  chamberB.updateCalculations = function() {
    originalUpdateB.call(chamberB);
    updateComparisonDisplay();
  };

  // Trigger initial physical computation mapping
  chamberA.updateCalculations();
  chamberB.updateCalculations();
  updateComparisonDisplay();

  // Unified Frame Loop Animation
  function loop() {
    chamberA.updateAndRender();
    chamberB.updateAndRender();
    requestAnimationFrame(loop);
  }
  
  loop();
});

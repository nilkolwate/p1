class AzureStepper {
  constructor(containerId, onComplete) {
    this.container = document.getElementById(containerId);
    this.onComplete = onComplete;
    this.currentStep = 1;
    this.totalSteps = 5;
    this.creds = {
      tenantId: '',
      clientId: '',
      clientSecret: '',
      subscriptionId: ''
    };
    this.init();
  }

  init() {
    this.render();
    this.bindEvents();
    this.updateUI();
  }

  render() {
    this.container.innerHTML = `
      <div class="stepper-overlay" id="stepper-overlay">
        <div class="stepper-outer-container">
          <div class="stepper-circle-container">
            <div class="stepper-indicator-row" id="stepper-indicators">
              <!-- Indicators will be generated here -->
            </div>
            
            <div class="stepper-content-default">
              <div class="stepper-step" data-step="1">
                <h2>Welcome to Green Cloud</h2>
                <p>To detect Zombie Resources, we need to connect to your Azure environment securely.</p>
                <p>You will need your Service Principal details.</p>
              </div>
              
              <div class="stepper-step" data-step="2">
                <h2>Authentication</h2>
                <p>Enter your Tenant and Client ID</p>
                <label class="stepper-label">Tenant ID</label>
                <input type="text" class="stepper-input" id="inp-tenant" placeholder="e.g. 00000000-0000-0000-0000-000000000000">
                <label class="stepper-label">Client ID</label>
                <input type="text" class="stepper-input" id="inp-client" placeholder="e.g. 11111111-1111-1111-1111-111111111111">
              </div>
              
              <div class="stepper-step" data-step="3">
                <h2>Secure Secret</h2>
                <p>Enter your Service Principal Client Secret</p>
                <label class="stepper-label">Client Secret</label>
                <input type="password" class="stepper-input" id="inp-secret" placeholder="••••••••••••••••">
              </div>
              
              <div class="stepper-step" data-step="4">
                <h2>Target Environment</h2>
                <p>Which Azure Subscription should we scan?</p>
                <label class="stepper-label">Subscription ID</label>
                <input type="text" class="stepper-input" id="inp-sub" placeholder="e.g. 22222222-2222-2222-2222-222222222222">
              </div>

              <div class="stepper-step" data-step="5">
                <h2>Ready to Scan</h2>
                <p>Your credentials are securely stored for this session.</p>
                <p>Click Complete to initiate the live scan of your Azure environment.</p>
              </div>
            </div>

            <div class="stepper-footer-container">
              <div class="stepper-footer-nav" id="stepper-nav">
                <button class="stepper-back-button" id="btn-back">Back</button>
                <button class="stepper-next-button" id="btn-next">Continue</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const indicatorRow = document.getElementById('stepper-indicators');
    let indicatorsHTML = '';
    for (let i = 1; i <= this.totalSteps; i++) {
      indicatorsHTML += `
        <div class="stepper-indicator-wrap">
          <div class="step-indicator" data-indicator="${i}">
            <div class="step-indicator-inner">
              <span class="step-number">${i}</span>
            </div>
          </div>
          ${i < this.totalSteps ? `<div class="step-connector" data-connector="${i}"><div class="step-connector-inner"></div></div>` : ''}
        </div>
      `;
    }
    indicatorRow.innerHTML = indicatorsHTML;
  }

  bindEvents() {
    document.getElementById('btn-back').addEventListener('click', () => this.prevStep());
    document.getElementById('btn-next').addEventListener('click', () => {
      if (this.currentStep === this.totalSteps) {
        this.complete();
      } else {
        this.nextStep();
      }
    });

    // Inputs
    const updateCreds = () => {
      this.creds.tenantId = document.getElementById('inp-tenant').value;
      this.creds.clientId = document.getElementById('inp-client').value;
      this.creds.clientSecret = document.getElementById('inp-secret').value;
      this.creds.subscriptionId = document.getElementById('inp-sub').value;
      this.validateStep();
    };

    document.getElementById('inp-tenant').addEventListener('input', updateCreds);
    document.getElementById('inp-client').addEventListener('input', updateCreds);
    document.getElementById('inp-secret').addEventListener('input', updateCreds);
    document.getElementById('inp-sub').addEventListener('input', updateCreds);

    // Allow Enter key to trigger 'Continue'
    document.getElementById('stepper-container').addEventListener('keyup', (e) => {
      if (e.key === 'Enter') {
        const btnNext = document.getElementById('btn-next');
        if (btnNext && !btnNext.disabled) {
          btnNext.click();
        }
      }
    });
  }

  updateUI(direction = 1) {
    // Update Steps
    const steps = document.querySelectorAll('.stepper-step');
    steps.forEach((step, idx) => {
      const stepNum = idx + 1;
      step.className = 'stepper-step';
      if (stepNum === this.currentStep) {
        step.classList.add('active');
      } else if (stepNum < this.currentStep) {
        step.classList.add('exit-left');
      } else {
        step.classList.add('exit-right');
      }
    });

    // Update Indicators
    for (let i = 1; i <= this.totalSteps; i++) {
      const ind = document.querySelector(`.step-indicator[data-indicator="${i}"]`);
      if (ind) {
        ind.className = 'step-indicator';
        if (i === this.currentStep) {
          ind.classList.add('active');
          ind.querySelector('.step-indicator-inner').innerHTML = '<div class="active-dot"></div>';
        } else if (i < this.currentStep) {
          ind.classList.add('complete');
          ind.querySelector('.step-indicator-inner').innerHTML = '<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" style="width:1rem;height:1rem"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>';
        } else {
          ind.querySelector('.step-indicator-inner').innerHTML = `<span class="step-number">${i}</span>`;
        }
      }

      const conn = document.querySelector(`.step-connector[data-connector="${i}"]`);
      if (conn) {
        if (i < this.currentStep) {
          conn.classList.add('complete');
        } else {
          conn.classList.remove('complete');
        }
      }
    }

    // Update Buttons
    const btnBack = document.getElementById('btn-back');
    const btnNext = document.getElementById('btn-next');
    
    if (this.currentStep === 1) {
      btnBack.classList.add('inactive');
      document.getElementById('stepper-nav').classList.remove('spread');
      document.getElementById('stepper-nav').classList.add('end');
    } else {
      btnBack.classList.remove('inactive');
      document.getElementById('stepper-nav').classList.add('spread');
      document.getElementById('stepper-nav').classList.remove('end');
    }

    if (this.currentStep === this.totalSteps) {
      btnNext.innerText = 'Complete';
    } else {
      btnNext.innerText = 'Continue';
    }

    this.validateStep();
  }

  validateStep() {
    const btnNext = document.getElementById('btn-next');
    let valid = true;
    if (this.currentStep === 2) {
      valid = this.creds.tenantId.trim() !== '' && this.creds.clientId.trim() !== '';
    } else if (this.currentStep === 3) {
      valid = this.creds.clientSecret.trim() !== '';
    } else if (this.currentStep === 4) {
      valid = this.creds.subscriptionId.trim() !== '';
    }
    btnNext.disabled = !valid;
  }

  nextStep() {
    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
      this.updateUI(1);
    }
  }

  prevStep() {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.updateUI(-1);
    }
  }

  open() {
    document.getElementById('stepper-overlay').classList.add('open');
  }

  close() {
    document.getElementById('stepper-overlay').classList.remove('open');
  }

  complete() {
    this.close();
    if (this.onComplete) {
      this.onComplete(this.creds);
    }
  }
}

window.AzureStepper = AzureStepper;

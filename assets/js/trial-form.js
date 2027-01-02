(function () {
  // Same Apps Script as enroll-form.js; it handles formType "trial" separately.
  var APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzs8A69iTSSRwieKv8paarL8XXVgOeemVFiWZLHoL9SEWrK7L8g9uSsC9-HlBjQvcyz8w/exec';

  function init() {
    var form = document.getElementById('trial-form');
    if (!form) return;

    var fields = {
      name: form.querySelector('[name="learnerName"]'),
      mobile: form.querySelector('[name="contactNo"]'),
      email: form.querySelector('[name="email"]')
    };

    // Only on forms with a class picker: kids classes also ask for the child's name and age.
    var classSelect = form.querySelector('select[name="availability"]');
    var childFields = document.getElementById('trial-child-fields');

    function isKidClass() {
      return !!classSelect && classSelect.value.indexOf('(Kid Class)') !== -1;
    }

    function updateChildFields() {
      childFields.classList.toggle('hidden', !isKidClass());
      document.getElementById('trialNameLabel').textContent = isKidClass() ? 'Parent/guardian name' : 'Name';
    }

    if (classSelect) {
      classSelect.addEventListener('change', updateChildFields);
      updateChildFields();
    }

    function check(input, ok) {
      var errorEl = input.parentNode.querySelector('.trial-error');
      errorEl.classList.toggle('hidden', ok);
      return ok;
    }

    function validate() {
      var email = fields.email.value.trim();
      var ok = check(fields.name, fields.name.value.trim().length > 0);
      if (isKidClass()) {
        var age = Number(value('childAge'));
        ok = check(form.querySelector('[name="childName"]'), value('childName') !== '') && ok;
        ok = check(form.querySelector('[name="childAge"]'), age >= 6 && age <= 14) && ok;
      }
      ok = check(fields.mobile, fields.mobile.value.replace(/\D/g, '').length >= 8) && ok;
      ok = check(fields.email, email === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) && ok;
      if (!ok) {
        var firstError = Array.prototype.find.call(form.querySelectorAll('.trial-error:not(.hidden)'), function (el) {
          return el.offsetParent !== null; // skip errors inside hidden child fields
        });
        firstError.parentNode.querySelector('input').focus();
      }
      return ok;
    }

    function value(name) {
      return form.querySelector('[name="' + name + '"]').value.trim();
    }

    // The child's details go in the message, so the Apps Script and sheet need no extra columns.
    function messageText() {
      if (!isKidClass()) return value('message');
      var child = 'Child: ' + value('childName') + ', age ' + value('childAge');
      return value('message') ? child + '. ' + value('message') : child;
    }

    function cameFromGoogleAds() {
      return /[?&](gclid|gbraid)=/.test(location.search);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate()) return;

      var submitBtn = form.querySelector('button[type="submit"]');
      var errorEl = document.getElementById('trial-submit-error');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
      errorEl.classList.add('hidden');

      // Wizard fields the trial form doesn't ask for are sent blank.
      var payload = {
        formType: 'trial',
        sourcePage: location.pathname + location.search,
        learnerName: value('learnerName'),
        email: value('email'),
        contactNo: value('contactNo'),
        message: messageText(),
        ageRange: '',
        parentGuardianName: '',
        parentGuardianContact: '',
        interests: '',
        priorExperience: '',
        availability: value('availability'),
        emergencyContact: '',
        waiverAccepted: false,
        signatureName: '',
        howHeard: cameFromGoogleAds() ? 'Google' : '',
        website: value('website')
      };

      fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.text(); })
        .then(function (text) {
          var data = JSON.parse(text);
          if (data.success) {
            showSuccess();
          } else {
            showError();
          }
        })
        .catch(showError);

      function showSuccess() {
        // Same conversion events thank-you.html fires for the full enrolment.
        if (typeof gtag === 'function') gtag('event', 'generate_lead');
        if (typeof fbq === 'function') fbq('track', 'Lead');
        form.classList.add('hidden');
        var success = document.getElementById('trial-success');
        success.classList.remove('hidden');
        success.focus();
      }

      function showError() {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Book my free class';
        errorEl.classList.remove('hidden');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();

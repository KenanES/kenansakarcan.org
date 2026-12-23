/* Click-to-load PDF reader. */
/* The PDF loads only on request. On a computer it opens in the browser's own viewer inside the
   page; phones handle embedded PDFs poorly, so there the button opens the PDF directly. */
(function () {
  var PDF = 'https://igyfoundation.org.uk/wp-content/uploads/2021/03/Full_Collection_Nomad_Letters_.pdf';
  var btn = document.getElementById('read'), box = document.getElementById('viewer');
  var phone = window.matchMedia('(max-width: 767px), (pointer: coarse)');
  btn.addEventListener('click', function () {
    if (phone.matches) { window.open(PDF, '_blank', 'noopener'); return; }
    var f = document.createElement('iframe');
    f.src = PDF + '#view=FitH';
    f.title = 'Nomad Investment Partnership Letters (PDF)';
    box.replaceChildren(f);
    box.classList.add('loaded');
  });
})();

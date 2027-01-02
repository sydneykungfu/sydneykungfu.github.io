document.addEventListener('DOMContentLoaded', () => {
    fetch('/includes/navigation.html')
        .then(response => response.text())
        .then(data => {
            document.getElementById('navigation-placeholder').innerHTML = data;

            // Add menu toggle functionality after navigation is loaded
            const menuToggle = document.getElementById('menu-toggle');
            const menu = document.getElementById('menu');
            const menuLinks = menu.querySelectorAll('a');

            menuToggle.addEventListener('click', () => {
                menu.classList.toggle('hidden');
            });

            menuLinks.forEach(link => {
                link.addEventListener('click', () => {
                    if (!menu.classList.contains('hidden')) {
                        menu.classList.add('hidden');
                    }
                });
            });
        })
        .catch(error => console.error('Error loading navigation:', error))
        .then(() => {
            // Dynamically set Home link based on path
            const homeLink = document.getElementById('home-link');
            const enrollLink = document.getElementById('enroll-link');
            const localClassLink = document.getElementById('local-class-link');
            const aboutSifuAngusLink = document.getElementById('about-sifu-angus-link');
            const contactLink = document.getElementById('contact-link');
            const choyleefutHistoryLink = document.getElementById('choyleefut-history-link');
            const faqLink = document.getElementById('faq-link');
            
            // Absolute paths, so links also work from subfolders such as /zh/blog/
            const langMatch = location.pathname.match(/^\/zh(-CN)?\//);
            const base = langMatch ? langMatch[0] : '/';
            homeLink.href = base + 'index.html';
            enrollLink.href = base + 'enroll.html';
            localClassLink.href = base + 'index.html#schedule';
            aboutSifuAngusLink.href = base + 'about-sifu-angus.html';
            contactLink.href = base + 'index.html#contact';
            choyleefutHistoryLink.href = base + 'choyleefut-history.html';
            faqLink.href = base + 'index.html#faq';

        });
});

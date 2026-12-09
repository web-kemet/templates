import type { ImageMetadata } from 'astro';
import type { IconName } from './icons';
import { url } from '../utils/url';

import avatar1 from '../assets/photos/avatar-1.jpg';
import avatar2 from '../assets/photos/avatar-2.jpg';
import avatar3 from '../assets/photos/avatar-3.jpg';
import avatar4 from '../assets/photos/avatar-4.jpg';
import avatar5 from '../assets/photos/avatar-5.jpg';
import avatar6 from '../assets/photos/avatar-6.jpg';
import case1 from '../assets/photos/case-1.jpg';
import case2 from '../assets/photos/case-2.jpg';
import case3 from '../assets/photos/case-3.jpg';
import case4 from '../assets/photos/case-4.jpg';
import case5 from '../assets/photos/case-5.jpg';
import case6 from '../assets/photos/case-6.jpg';

export const site = {
  name: 'MAC',
  title: 'MAC – Digital Marketing & SEO Agency',
  description:
    'An award-winning SEO agency with disciplines in digital marketing, design, and website development. Focused on understanding you.',
};

export type NavLink = { label: string; href: string; icon: IconName; desc: string };
export type NavItem = {
  label: string;
  href: string;
  children?: NavLink[];
  promo?: { title: string; text: string; href: string };
};

export const nav: NavItem[] = [
  {
    label: 'Service',
    href: '#services',
    children: [
      { label: 'Search engine optimization', href: '#services', icon: 'search', desc: 'Rank higher and get found' },
      { label: 'Social media marketing', href: '#services', icon: 'megaphone', desc: 'Build an audience that engages' },
      {
        label: 'Pay-per-click advertising',
        href: '#services',
        icon: 'mouse-pointer-click',
        desc: 'Ads that pay for themselves',
      },
      { label: 'Content creation', href: '#services', icon: 'pen-line', desc: 'Stories that convert readers' },
    ],
    promo: { title: 'Free SEO audit', text: "See what's holding your site back", href: '#contact' },
  },
  {
    label: 'Agency',
    href: '#about',
    children: [
      { label: 'About us', href: '#about', icon: 'users', desc: 'The team behind the results' },
      { label: 'How we work', href: '#about', icon: 'route', desc: 'From first call to growth' },
      { label: 'Testimonials', href: '#testimonials', icon: 'message-square-quote', desc: 'What our clients say' },
    ],
  },
  {
    label: 'Case study',
    href: '#work',
    children: [
      { label: 'UI/UX design', href: '#work', icon: 'layout-template', desc: 'Products people love to use' },
      {
        label: 'Digital marketing',
        href: '#work',
        icon: 'chart-no-axes-combined',
        desc: 'Campaigns with measurable growth',
      },
      { label: 'Branding', href: '#work', icon: 'palette', desc: 'Identities that stand out' },
    ],
    promo: { title: 'Featured: Ai Wave', text: 'How we launched an AI chatbot app', href: '#work' },
  },
  {
    label: 'Resources',
    href: '#blog',
    children: [
      { label: 'Blog', href: '#blog', icon: 'book-open', desc: 'Insights on SEO and growth' },
      { label: 'FAQs', href: '#faq', icon: 'circle-help', desc: 'Answers to common questions' },
    ],
  },
  { label: 'Contact', href: '#contact' },
];

export const brands = [
  { src: url('/images/brand-1.png'), alt: 'Afterpay', width: 109, height: 34 },
  { src: url('/images/brand-2.png'), alt: 'Basecamp', width: 115, height: 34 },
  { src: url('/images/brand-3.png'), alt: 'Maze', width: 99, height: 34 },
];

export const team: ImageMetadata[] = [avatar1, avatar2, avatar3, avatar4];

export const categories = [
  { id: 'all', label: 'All Work', count: 20 },
  { id: 'design', label: 'UI/UX Design', count: 10 },
  { id: 'marketing', label: 'Digital Marketing', count: 5 },
  { id: 'branding', label: 'Branding', count: 5 },
];

export type Case = { title: string; client: string; year: number; category: string; image: ImageMetadata };

export const cases: Case[] = [
  { title: 'Studio Flow – Creative Workspace', client: 'Flow Studio', year: 2023, category: 'design', image: case1 },
  { title: 'Ai Wave – Ai Chatbot Mobile App', client: 'Ai Corporation', year: 2023, category: 'design', image: case2 },
  {
    title: 'App Lancer – Freelance Marketplace',
    client: 'Lancer Corporation',
    year: 2023,
    category: 'design',
    image: case3,
  },
  { title: 'Palette – Brand Identity System', client: 'Palette Co', year: 2022, category: 'branding', image: case4 },
  { title: 'Sketchbook – Product Discovery', client: 'Northwind', year: 2022, category: 'branding', image: case5 },
  { title: 'Metric – SEO Growth Campaign', client: 'Metric Labs', year: 2023, category: 'marketing', image: case6 },
];

export const testimonials = [
  {
    quote:
      'They thoroughly analyze our industry and target audience, allowing them to develop customized campaigns that effectively reach and engage our customers. Their creative ideas and cutting-edge techniques have helped us stay ahead of the competition.',
    name: 'Michael Kaizer',
    role: 'CEO of Basecamp Corp',
    avatar: avatar3,
  },
  {
    quote:
      'Working with this agency has been a true partnership. They took the time to understand our goals, and within six months our organic traffic doubled while our cost per lead dropped by a third.',
    name: 'Sophia Martinez',
    role: 'Marketing Lead at Afterpay',
    avatar: avatar2,
  },
  {
    quote:
      'What sets them apart is their commitment to transparency. Every report is clear, every decision is backed by data, and every campaign is tuned until it performs. We finally know where our budget goes.',
    name: 'Daniel Brooks',
    role: 'Founder of Maze Labs',
    avatar: avatar4,
  },
  {
    quote:
      'From the first workshop to launch, the team was sharp, fast and genuinely invested in our success. Our new brand and website have changed how customers see us – and the numbers show it.',
    name: 'Amelia Chen',
    role: 'COO of Palette Co',
    avatar: avatar5,
  },
  {
    quote:
      'They rebuilt our paid search strategy from the ground up. Return on ad spend is up 180%, and the weekly check-ins mean we are never left guessing about what comes next.',
    name: 'Robert Hale',
    role: 'Director at Northwind',
    avatar: avatar6,
  },
];

export const faqs = [
  {
    q: 'Why is digital marketing important for my business?',
    a: 'Digital marketing allows businesses to reach and engage with a wider audience, generate leads, drive website traffic, and increase brand visibility. It provides measurable results, allows for targeted marketing efforts, and enables businesses to adapt and optimize their strategies based on data and insights.',
  },
  {
    q: "How can digital marketing help improve my website's visibility?",
    a: 'Through search engine optimization, quality content and smart link building, we make your site easier for search engines to understand and rank. Paid search and social campaigns put you in front of the right audience while organic rankings grow.',
  },
  {
    q: 'How long does it take to see results from digital marketing efforts?',
    a: 'Paid campaigns can deliver traffic within days. SEO and content usually show meaningful gains in three to six months, compounding over time. We share clear milestones up front so you always know what to expect.',
  },
  {
    q: 'How do you measure the success of digital marketing campaigns?',
    a: 'We agree on the metrics that matter to your business – traffic, leads, conversions, revenue and return on ad spend — and track them in a shared dashboard with monthly reports and recommendations.',
  },
];

export const posts = [
  {
    title: 'How a Digital Marketing Agency Can Boost Your Business',
    excerpt:
      'We are the top digital marketing agency for branding corp. We offer a full range of engine optimization, content and paid media services.',
    color: 'bg-info',
    readTime: '5 min read',
  },
  {
    title: 'The Latest Trends and Strategies with a Digital Marketing Agency',
    excerpt:
      'Working with this digital marketing agency has been a true partnership. They have taken the time to understand our goals.',
    color: 'bg-danger',
    readTime: '5 min read',
  },
  {
    title: 'Maximizing ROI with the Expertise of a Digital Marketing Agency',
    excerpt:
      'What sets this digital marketing agency apart is their commitment to transparency and measurable, data-driven results.',
    color: 'bg-secondary',
    readTime: '5 min read',
  },
];

export const footer = {
  about:
    'We help ambitious brands grow with SEO, social media, paid ads and content that converts — measurable, transparent and built around you.',
  social: [
    { label: 'Facebook', icon: 'facebook-f', href: '#' },
    { label: 'Twitter', icon: 'twitter', href: '#' },
    { label: 'LinkedIn', icon: 'linkedin-in', href: '#' },
    { label: 'Instagram', icon: 'instagram', href: '#' },
  ],
  columns: [
    {
      title: 'Navigation',
      links: [
        { label: 'Service', href: '#services' },
        { label: 'Agency', href: '#about' },
        { label: 'Case Study', href: '#work' },
        { label: 'Resource', href: '#blog' },
        { label: 'Contact', href: '#contact' },
      ],
    },
    {
      title: 'Services',
      links: [
        { label: 'SEO', href: '#services' },
        { label: 'Social media', href: '#services' },
        { label: 'PPC advertising', href: '#services' },
        { label: 'Content creation', href: '#services' },
        { label: 'Branding', href: '#work' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Privacy Policy', href: '#' },
        { label: 'Terms of Service', href: '#' },
        { label: 'Cookie Policy', href: '#' },
        { label: 'Copyright', href: '#' },
      ],
    },
  ],
  contact: [
    { icon: 'phone', label: '(406) 555-0120', href: 'tel:4065550120' },
    { icon: 'envelope', label: 'hello@mac-agency.com', href: 'mailto:hello@mac-agency.com' },
    { icon: 'location-dot', label: '2972 Westheimer Rd. Santa Ana, Illinois 85486' },
  ],
} as const;

// "How we work" video – replace with your own YouTube embed URL
export const video = 'https://www.youtube-nocookie.com/embed/zpOULjyy-n8?autoplay=1&rel=0';

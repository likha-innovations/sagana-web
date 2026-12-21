import { Route, Routes } from 'react-router'
import { SiteLayout } from '@/layout/site-layout'
import { AboutPage } from '@/routes/about'
import { ContactPage } from '@/routes/contact'
import { FeaturesPage } from '@/routes/features'
import { HomePage } from '@/routes/home'
import { NotFoundPage } from '@/routes/not-found'

export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="features" element={<FeaturesPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

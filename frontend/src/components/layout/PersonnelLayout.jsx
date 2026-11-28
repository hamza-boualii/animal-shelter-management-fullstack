import { useState, useEffect } from 'react'
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import RafiqLogoIcon from '../ui/RafiqLogoIcon'

export default function PersonnelLayout() {
  const { utilisateur, deconnecter } = useAuth()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('sidebar-collapsed', collapsed ? 'true' : 'false')
      if (collapsed) {
        document.documentElement.classList.add('sidebar-collapsed')
      } else {
        document.documentElement.classList.remove('sidebar-collapsed')
      }
    } catch {
      // ignore storage errors
    }
  }, [collapsed])

  const toggleSidebar = () => {
    setCollapsed((prev) => !prev)
  }

  const gererDeconnexion = () => {
    deconnecter()
    navigate('/login')
  }

  const initialNom = (utilisateur?.nom || 'H').charAt(0).toUpperCase()

  const navItems = [
    {
      to: '/personnel',
      end: true,
      label: 'Assistant Rafiq',
      icon: (
        <svg className="h-5 w-auto flex-shrink-0" fill="none" viewBox="0 0 17 25" xmlns="http://www.w3.org/2000/svg">
          <path clipRule="evenodd" d="M4.40517 0.102088C4.62117 0.198678 4.81617 0.357766 4.99317 0.56799C5.28817 0.915712 5.53718 1.41342 5.72718 2.00318C5.91818 2.59635 6.04218 3.25316 6.08918 3.91224C6.71878 3.5075 7.41754 3.26103 8.13818 3.18953L8.18918 3.18498C9.05919 3.10544 9.91919 3.28384 10.6692 3.72361C10.7702 3.78384 10.8692 3.84861 10.9662 3.91679C11.0162 3.27021 11.1382 2.62817 11.3262 2.04863C11.5162 1.45773 11.7652 0.961166 12.0592 0.612308C12.2235 0.410338 12.4245 0.251368 12.6482 0.146406C12.9052 0.032771 13.1782 0.0123167 13.4442 0.098679C13.8452 0.228223 14.1892 0.516855 14.4602 0.936167C14.7082 1.3191 14.8942 1.81 15.0212 2.39863C15.2512 3.45998 15.2912 4.85655 15.1362 6.54061L15.1892 6.58607L15.2152 6.60766C15.9722 7.26219 16.4992 8.19513 16.7782 9.27807C17.2133 10.9678 16.9943 12.8632 16.2442 13.9235L16.2262 13.9473L16.2282 13.9507C16.6453 14.8166 16.8983 15.7314 16.9523 16.678L16.9543 16.7121C17.0183 17.9223 16.7542 19.1404 16.1402 20.337L16.1332 20.3484L16.1432 20.3756C16.6152 21.6904 16.7632 23.0142 16.5812 24.3369L16.5752 24.3813C16.547 24.5744 16.4525 24.7472 16.3125 24.8612C16.1725 24.9753 15.9983 25.0219 15.8282 24.9903C15.744 24.9753 15.6632 24.9417 15.5904 24.8912C15.5177 24.8408 15.4544 24.7744 15.4042 24.696C15.3541 24.6178 15.318 24.529 15.2981 24.4347C15.2782 24.3406 15.2748 24.2428 15.2882 24.1472C15.4552 22.9733 15.2982 21.7961 14.8082 20.5984C14.7625 20.4871 14.7422 20.3645 14.7492 20.242C14.7562 20.1194 14.7902 20.0009 14.8482 19.8972L14.8522 19.8904C15.4562 18.8404 15.7062 17.8109 15.6522 16.7996C15.6062 15.9143 15.3272 15.045 14.8522 14.2166C14.7598 14.0556 14.7269 13.8597 14.7606 13.6713C14.7943 13.4829 14.8918 13.3171 15.0322 13.2098L15.0412 13.203C15.2842 13.0223 15.5082 12.561 15.6212 11.9303C15.7459 11.1846 15.7133 10.4159 15.5262 9.68716C15.3212 8.89171 14.9462 8.22809 14.4212 7.77468C13.8262 7.25878 13.0382 7.00992 12.0412 7.08151C11.9108 7.09115 11.7809 7.05613 11.6682 6.98097C11.5556 6.90581 11.4653 6.79399 11.4092 6.65993C11.0952 5.90426 10.6372 5.36336 10.0662 5.02814C9.51799 4.71723 8.90425 4.58657 8.29418 4.65087C7.04918 4.76337 5.95118 5.56108 5.62418 6.56675C5.57792 6.70829 5.4947 6.8304 5.38568 6.91672C5.27666 7.00301 5.14703 7.04942 5.01417 7.0497C3.94717 7.05197 3.12117 7.33606 2.51717 7.84855C1.99517 8.29172 1.63916 8.91103 1.45116 9.65307C1.28104 10.3515 1.25774 11.0857 1.38316 11.7962C1.49516 12.4303 1.71416 12.9553 1.96517 13.2382L1.97317 13.2462C2.18517 13.4814 2.23017 13.8485 2.08217 14.1382C1.72216 14.845 1.45316 15.8984 1.40916 16.9109C1.35916 18.0677 1.59516 19.0722 2.12817 19.7927L2.14417 19.8143C2.22461 19.9208 2.27633 20.0514 2.29319 20.1905C2.31003 20.3295 2.29127 20.4711 2.23917 20.5984C1.66316 22.0029 1.48616 23.1574 1.67716 24.0665C1.71148 24.2556 1.67954 24.4524 1.58812 24.6149C1.4967 24.7776 1.35302 24.8933 1.18766 24.9374C1.0223 24.9817 0.848322 24.9506 0.702741 24.8512C0.557141 24.7517 0.451463 24.5917 0.408163 24.4051C0.165162 23.2483 0.330162 21.9233 0.881162 20.4302L0.895162 20.3904L0.887162 20.3768C0.616341 19.9222 0.414243 19.4195 0.289162 18.8893L0.284162 18.8677C0.132362 18.2062 0.0726416 17.5218 0.107162 16.8393C0.151162 15.8052 0.385163 14.7462 0.729162 13.8962L0.741162 13.8666L0.739162 13.8644C0.446163 13.3894 0.229162 12.7814 0.109162 12.1087L0.104162 12.0814C-0.0611788 11.1431 -0.0293187 10.1737 0.197162 9.25194C0.459163 8.21218 0.974162 7.31901 1.73316 6.67356C1.79316 6.62243 1.85616 6.57129 1.91916 6.52357C1.76016 4.827 1.80016 3.42134 2.03117 2.35317C2.15817 1.76455 2.34517 1.27365 2.59317 0.890713C2.86317 0.472537 3.20717 0.183905 3.60817 0.0532252C3.87417 -0.0331371 4.14817 -0.0126829 4.40517 0.102088ZM8.52118 10.4315C9.45719 10.4315 10.3212 10.7871 10.9672 11.403C11.5972 12.0019 11.9722 12.8064 11.9722 13.6076C11.9722 14.6166 11.5662 15.403 10.8392 15.9052C10.2192 16.3314 9.38819 16.5382 8.43618 16.5382C7.42718 16.5382 6.56518 16.2439 5.94318 15.7041C5.32618 15.17 4.98017 14.42 4.98017 13.6076C4.98017 12.8042 5.37818 11.9973 6.03618 11.3962C6.70418 10.786 7.58618 10.4315 8.52118 10.4315ZM8.52118 11.4496C7.82742 11.4428 7.15204 11.7031 6.60518 12.1883C6.14418 12.6087 5.88318 13.1371 5.88318 13.6087C5.88318 14.095 6.09318 14.5507 6.49318 14.8973C6.94818 15.2916 7.61718 15.52 8.43618 15.52C9.23519 15.52 9.90919 15.353 10.3682 15.0359C10.8312 14.7178 11.0682 14.2564 11.0682 13.6076C11.0682 13.1269 10.8222 12.5962 10.3852 12.1803C9.90119 11.7201 9.24519 11.4496 8.52118 11.4496ZM9.18319 12.8246L9.18719 12.8292C9.30719 13.0007 9.28219 13.2496 9.13119 13.386L8.83919 13.6473V14.1541C8.83865 14.267 8.79877 14.375 8.72829 14.4544C8.6578 14.5339 8.56246 14.5783 8.46318 14.578C8.3639 14.5783 8.26856 14.5339 8.19808 14.4544C8.12758 14.375 8.0877 14.267 8.08718 14.1541V13.6314L7.81618 13.3837C7.78042 13.3511 7.7507 13.3109 7.72872 13.2652C7.70674 13.2195 7.69294 13.1694 7.6881 13.1176C7.68326 13.0658 7.6875 13.0135 7.70056 12.9636C7.71362 12.9137 7.73524 12.8672 7.76418 12.8269C7.8232 12.7452 7.9082 12.6934 8.0007 12.6825C8.09318 12.6717 8.18572 12.7027 8.25818 12.7689L8.47318 12.9644L8.69318 12.7667C8.76538 12.7018 8.85702 12.6716 8.94854 12.6825C9.04009 12.6933 9.12427 12.7443 9.18319 12.8246ZM4.14317 10.644C4.62117 10.644 5.01017 11.0871 5.01017 11.6337C5.01043 11.8957 4.91917 12.1471 4.75641 12.3327C4.59365 12.5183 4.37273 12.6229 4.14217 12.6235C3.91195 12.6226 3.69143 12.518 3.52893 12.3327C3.36641 12.1474 3.27517 11.8965 3.27517 11.6349C3.27463 11.3729 3.36565 11.1213 3.52821 10.9355C3.69079 10.7497 3.91261 10.6449 4.14317 10.644ZM12.8492 10.644C13.3292 10.644 13.7172 11.0871 13.7172 11.6337C13.7175 11.8957 13.6262 12.1471 13.4634 12.3327C13.3007 12.5183 13.0798 12.6229 12.8492 12.6235C12.619 12.6226 12.3985 12.518 12.236 12.3327C12.0734 12.1474 11.9822 11.8965 11.9822 11.6349C11.9817 11.3729 12.0727 11.1213 12.2352 10.9355C12.3978 10.7497 12.6186 10.6449 12.8492 10.644ZM3.94017 1.47705L3.93717 1.47932C3.82131 1.53657 3.72239 1.63046 3.65217 1.74977L3.64717 1.75659C3.50917 1.97136 3.38917 2.28727 3.29917 2.70203C3.12917 3.48839 3.08317 4.55541 3.17517 5.86335C3.60517 5.7179 4.07417 5.62699 4.57917 5.59404L4.58917 5.5929L4.60817 5.55426C4.65417 5.46108 4.70317 5.37131 4.75617 5.28268C4.87917 4.40655 4.77817 3.35998 4.50317 2.50545C4.36917 2.09182 4.20617 1.76682 4.05017 1.5816C4.01797 1.5431 3.98207 1.5088 3.94317 1.47932L3.94017 1.47705ZM13.1142 1.52251L13.1122 1.52364C13.0733 1.55312 13.0374 1.58741 13.0052 1.62591C12.8492 1.81114 12.6852 2.13727 12.5522 2.5509C12.2622 3.45316 12.1652 4.56905 12.3222 5.47358L12.3802 5.58381L12.3882 5.59972H12.4182C12.9145 5.59988 13.4082 5.68101 13.8842 5.84062C13.9702 4.56337 13.9222 3.51907 13.7562 2.74749C13.6662 2.33272 13.5462 2.01682 13.4072 1.80205L13.4032 1.79523C13.3331 1.67548 13.2342 1.58121 13.1182 1.52364L13.1142 1.52251Z" fill="currentColor" fillRule="evenodd" />
        </svg>
      ),
    },
    {
      to: '/personnel/animaux',
      label: 'Animaux',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path d="M11.25 16.25h1.5L12 17z" />
          <path d="M16 14v.5" />
          <path d="M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444a11.702 11.702 0 0 0-.493-3.309" />
          <path d="M8 14v.5" />
          <path d="M8.5 8.5c-.384 1.05-1.083 2.028-2.344 2.5-1.931.722-3.576-.297-3.656-1-.113-.994 1.177-6.53 4-7 1.923-.321 3.651.845 3.651 2.235A7.497 7.497 0 0 1 14 5.277c0-1.39 1.844-2.598 3.767-2.277 2.823.47 4.113 6.006 4 7-.08.703-1.725 1.722-3.656 1-1.261-.472-1.855-1.45-2.239-2.5" />
        </svg>
      ),
    },
    {
      to: '/personnel/demandes',
      label: "Demandes d'adoption",
      icon: <span className="material-symbols-outlined text-[20px]">assignment</span>,
    },
    {
      to: '/personnel/dossiers-medicaux',
      label: 'Dossiers médicaux',
      icon: <span className="material-symbols-outlined text-[20px]">medical_services</span>,
    },
    {
      to: '/personnel/dons',
      label: 'Gestion des dons',
      icon: <span className="material-symbols-outlined text-[20px]">volunteer_activism</span>,
    },
  ]

  const suggestions = [
    { titre: 'Bilan de santé Max', prompt: 'Fais un point complet sur la fiche et le bilan de santé de Max.' },
    { titre: 'Synthèse adoptions octobre', prompt: 'Résume la synthèse des candidatures et adoptions du sanctuaire.' },
    { titre: 'Protocole soins Nala', prompt: 'Quel est le protocole de soins et le suivi pour Nala ?' },
    { titre: 'Fiche nouvel arrivant', prompt: 'Aide-moi à enregistrer un nouvel animal au sanctuaire pas à pas.' },
  ]

  const chargerSuggestion = (prompt) => {
    navigate('/personnel', { state: { promptPredefini: prompt } })
  }

  return (
    <div className="bg-[#FFF5EF] min-h-screen font-sans text-on-surface antialiased selection:bg-secondary-fixed selection:text-on-secondary-fixed">
      {/* SIDEBAR FIXE */}
      <aside
        id="app-sidebar"
        className={`antialiased font-['Plus_Jakarta_Sans',sans-serif] text-[15px] leading-[24px] font-normal fixed left-0 top-0 bottom-0 h-full bg-[#FFF8F5] border-r border-[#E8DFD8] z-40 flex flex-col justify-between transition-all duration-200 ease-in-out shadow-[0_1px_8px_rgba(52,46,43,0.03)] ${
          collapsed ? 'w-[4.5rem]' : 'w-64'
        }`}
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Logo Brand Header */}
          <div className="px-space-md pt-space-md pb-space-sm flex items-center justify-between">
            {!collapsed ? (
              <div className="sidebar-expanded-content flex items-center gap-space-sm min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-on-primary shadow-[0_1px_3px_rgba(52,46,43,0.08)] flex-shrink-0">
                  <RafiqLogoIcon className="w-5 h-5 fill-current" />
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-space-xs">
                    <span className="font-label-lg text-label-lg text-on-surface truncate">
                      Rafiq | رفيق
                    </span>
                  </div>
                  <span className="font-label-sm text-label-sm text-on-surface-variant truncate">
                    Personnel • Sanctuaire
                  </span>
                </div>
              </div>
            ) : (
              <div className="sidebar-collapsed-content w-full flex justify-center">
                <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-on-primary shadow-[0_1px_3px_rgba(52,46,43,0.08)]">
                  <RafiqLogoIcon className="w-5 h-5 fill-current" />
                </div>
              </div>
            )}
          </div>

          {/* Bouton Nouvelle conversation */}
          <div className="px-space-md py-space-sm">
            <button
              onClick={() => navigate('/personnel', { state: { reset: true, timestamp: Date.now() } })}
              className={`w-full flex items-center justify-center gap-space-sm py-space-sm rounded-xl bg-surface-container-lowest text-primary shadow-[0_1px_3px_rgba(52,46,43,0.05)] hover:bg-surface-container hover:text-on-surface transition-all duration-200 cursor-pointer ${
                collapsed ? 'px-0' : 'px-space-md'
              }`}
              type="button"
              title="Nouvelle conversation"
            >
              <span className="material-symbols-outlined text-[20px]">add</span>
              {!collapsed && (
                <span className="sidebar-expanded-content font-label-md text-label-md">
                  Nouvelle conversation
                </span>
              )}
            </button>
          </div>

          {/* Navigation Links */}
          <div className="px-space-sm pt-space-xs">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 text-[15px] leading-[24px] ${
                      isActive
                        ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                        : 'text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#F0E6E0]/50 font-medium'
                    } ${collapsed ? 'justify-center px-0' : ''}`
                  }
                >
                  <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
                    {item.icon}
                  </div>
                  {!collapsed && (
                    <span className="sidebar-expanded-content truncate text-[15px] leading-[24px]">
                      {item.label}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Section Conversations Récentes (masquée si collapsed) */}
          {!collapsed && (
            <div className="sidebar-expanded-content flex-1 overflow-y-auto px-space-md pb-space-sm pt-space-xl">
              <div className="flex items-center justify-between pb-space-xs px-space-xs mb-space-xs">
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] leading-[16px] uppercase tracking-[0.03em] text-[#8b716b] font-semibold">
                  Conversations récentes
                </span>
              </div>
              <div className="flex flex-col gap-1">
                {suggestions.map((sugg, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => chargerSuggestion(sugg.prompt)}
                    className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors text-left cursor-pointer w-full"
                  >
                    <span className="material-symbols-outlined text-[14px] leading-none text-outline group-hover:text-primary transition-colors flex-shrink-0 select-none">
                      chat_bubble
                    </span>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[13px] leading-[20px] font-normal text-on-surface-variant group-hover:text-on-surface truncate">
                      {sugg.titre}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Carte Utilisateur en bas */}
          <div className="mt-auto p-space-sm bg-surface-container-high/40 border border-[#ebdcd5] rounded-2xl m-space-sm shadow-[0_1px_3px_rgba(52,46,43,0.03)]">
            {!collapsed ? (
              <div className="sidebar-expanded-content flex items-center justify-between gap-space-xs">
                <div className="flex items-center gap-space-sm min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#C65335] text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-sm">
                    <span>{initialNom}</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-label-md text-on-surface truncate">
                      {utilisateur?.nom || 'Hamza Ben Salem'}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-surface-container-lowest font-semibold text-label-sm text-[#C65335] w-fit">
                      PERSONNEL
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={gererDeconnexion}
                  className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-error transition-colors flex-shrink-0 cursor-pointer"
                  title="Déconnexion"
                >
                  <span className="material-symbols-outlined text-[20px]">logout</span>
                </button>
              </div>
            ) : (
              <div className="sidebar-collapsed-content flex flex-col items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#C65335] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                  <span>{initialNom}</span>
                </div>
                <button
                  type="button"
                  onClick={gererDeconnexion}
                  className="p-1 rounded-lg text-on-surface-variant hover:text-error transition-colors cursor-pointer"
                  title="Déconnexion"
                >
                  <span className="material-symbols-outlined text-[18px]">logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ENVELOPPE DE MISE EN PAGE PRINCIPALE */}
      <div
        id="main-layout-wrapper"
        className={`bg-[#FFF5EF] transition-all duration-200 ease-in-out min-h-screen flex flex-col ${
          collapsed ? 'pl-[4.5rem]' : 'pl-64'
        }`}
      >
        {/* HEADER TOP FIXE */}
        <header
          id="main-header"
          className={`fixed top-0 right-0 h-16 bg-[#FFF5EF]/95 backdrop-blur-md shadow-[0_1px_8px_rgba(52,46,43,0.03)] border-b border-[#F0E6E0] z-30 transition-all duration-200 ease-in-out ${
            collapsed ? 'left-[4.5rem]' : 'left-64'
          }`}
        >
          <div className="h-16 w-full px-gutter flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                id="sidebar-toggle-btn"
                onClick={toggleSidebar}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#F0E6E0]/60 transition-colors duration-200 cursor-pointer"
                title={collapsed ? 'Agrandir le volet' : 'Réduire le volet'}
                type="button"
              >
                <span className="material-symbols-outlined text-[22px]">dock_to_right</span>
              </button>
            </div>
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#F0E6E0]/50 transition-colors duration-200"
              title="Ouvrir le site public Rafiq dans un nouvel onglet"
            >
              <span>Voir le site</span>
              <span className="material-symbols-outlined text-[16px]">open_in_new</span>
            </Link>
          </div>
        </header>

        {/* CONTENU PRINCIPAL DE LA PAGE */}
        <div className="flex-1 flex flex-col">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

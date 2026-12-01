import React from 'react';
import {
  Building2,
  Server,
  Database,
  ShieldCheck,
  Mail,
  CheckCircle2,
  UserCheck,
  AlertTriangle,
  DollarSign,
  Lock,
  Clock,
  Trash2,
  Heart,
  Compass,
  Users,
  Flag,
  MailCheck,
  Sparkles,
} from 'lucide-react';

export type LegalDocType = 'apropos' | 'mentions' | 'cgu' | 'confidentialite';

interface LegalContentProps {
  activeDoc: LegalDocType;
}

export const LegalContent: React.FC<LegalContentProps> = ({ activeDoc }) => {
  if (activeDoc === 'apropos') {
    return (
      <div className="space-y-4 animate-fade-in">
        {/* Hero */}
        <div className="p-5 rounded-2xl bg-[#E8D8C4]/55 dark:bg-zinc-900/80 border border-[#C7B7A3]/60 dark:border-zinc-800 space-y-2.5">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <Heart className="w-4 h-4" />
            <span>Notre mission</span>
          </div>
          <h3 className="font-serif font-bold text-lg sm:text-xl text-[#6D2932] dark:text-[#FFF9EB]">
            Moins de logistique, plus de vrais moments entre amis
          </h3>
          <p className="text-xs sm:text-sm text-[#27272A]/90 dark:text-zinc-300 leading-relaxed">
            <strong>Outlys</strong> rassemble dans un seul espace chaleureux et privé tout ce qu’il faut pour préparer un dîner, un week-end ou un grand voyage : fini les dizaines de messages dispersés, les tableurs oubliés et les photos introuvables.
          </p>
        </div>

        {/* Ce qu'Outlys réunit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/60 border border-[#C7B7A3]/50 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs">
              <Compass className="w-4 h-4" />
              <span>Sorties & Agenda complet</span>
            </div>
            <p className="text-xs text-[#27272A]/80 dark:text-zinc-300">
              Chaque événement dispose de sa fiche tableau de bord : décompte, lieu GPS, matériel à apporter, covoiturage, playlists et duplication en un clic.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/60 border border-[#C7B7A3]/50 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs">
              <Users className="w-4 h-4" />
              <span>Ouvert à tous, même sans compte</span>
            </div>
            <p className="text-xs text-[#27272A]/80 dark:text-zinc-300">
              Vos proches qui n’ont pas encore Outlys peuvent confirmer leur présence via un lien RSVP simple et être comptés dans les frais partagés.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/60 border border-[#C7B7A3]/50 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>100 % privé, 0 publicité</span>
            </div>
            <p className="text-xs text-[#27272A]/80 dark:text-zinc-300">
              Aucun algorithme invasif, aucune revente de données et aucune pub : vos groupes restent strictement privés entre les membres invités.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/60 border border-[#C7B7A3]/50 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs">
              <Sparkles className="w-4 h-4" />
              <span>Conçu avec soin en France</span>
            </div>
            <p className="text-xs text-[#27272A]/80 dark:text-zinc-300">
              Une application indépendante pensée pour durer, accessible sur le web et sur mobile, avec une écoute directe de sa communauté.
            </p>
          </div>
        </div>

        {/* Contact */}
        <div className="p-4 rounded-2xl bg-[#E8D8C4]/40 dark:bg-zinc-900/50 border border-[#C7B7A3]/50 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#6D2932] dark:text-[#FFF9EB]">
              Une idée, une question ou un retour ?
            </p>
            <p className="text-xs text-[#27272A]/75 dark:text-zinc-400">
              Écrivez-nous directement à contact@outlys.fr, nous lisons chaque message.
            </p>
          </div>
          <a
            href="mailto:contact@outlys.fr?subject=Contact%20Outlys"
            className="px-4 py-2 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Nous écrire</span>
          </a>
        </div>
      </div>
    );
  }

  if (activeDoc === 'mentions') {
    return (
      <div className="space-y-4 animate-fade-in">
        {/* 1. Éditeur */}
        <div className="p-4 rounded-2xl bg-[#E8D8C4]/50 dark:bg-zinc-900/80 border border-[#C7B7A3]/50 dark:border-zinc-800 space-y-2">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <Building2 className="w-4 h-4" />
            <span>1. Éditeur de la plateforme</span>
          </div>
          <p className="text-xs sm:text-sm">
            L'application et le service <strong>Outlys</strong> (<em>outlys.fr</em>) sont édités par{' '}
            <strong>l'Entreprise individuelle Outlys</strong>, en cours d'immatriculation au Registre National des Entreprises (RNE).
          </p>
          <div className="pt-1 space-y-1 text-xs sm:text-sm">
            <p className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300 shrink-0" />
              <span>
                <strong>Contact officiel :</strong>{' '}
                <a
                  href="mailto:contact@outlys.fr"
                  className="text-[#6D2932] dark:text-amber-300 font-semibold underline underline-offset-2"
                >
                  contact@outlys.fr
                </a>
              </span>
            </p>
            <p>
              <strong>Direction de la publication :</strong> Fondateur d'Outlys, joignable à l'adresse ci-dessus.
            </p>
          </div>
        </div>

        {/* 2. Hébergement & Infrastructure */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-white/75 dark:bg-zinc-900/60 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
              <Server className="w-4 h-4" />
              <span>Hébergement Web & API</span>
            </div>
            <p className="text-xs text-[#27272A]/90 dark:text-zinc-300">
              <strong>Vercel Inc.</strong> — 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (vercel.com).
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/75 dark:bg-zinc-900/60 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-1.5">
            <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
              <Database className="w-4 h-4" />
              <span>Base de données</span>
            </div>
            <p className="text-xs text-[#27272A]/90 dark:text-zinc-300">
              <strong>Neon, Inc.</strong> — 1639 11th Street, Suite 101, Santa Monica, CA 90404, États-Unis (neon.tech).
            </p>
          </div>
        </div>

        {/* 3. Services techniques complémentaires */}
        <div className="p-4 rounded-2xl bg-white/75 dark:bg-zinc-900/60 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <MailCheck className="w-4 h-4" />
            <span>3. E-mails transactionnels & Temps réel</span>
          </div>
          <p className="text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300">
            Les e-mails transactionnels (vérification de compte, invitations, réinitialisation de mot de passe, rappels d'événements) sont acheminés via un prestataire spécialisé sécurisé, et la synchronisation instantanée des discussions repose sur des canaux chiffrés (Pusher).
          </p>
        </div>

        {/* 4. Propriété intellectuelle */}
        <div className="p-4 rounded-2xl bg-[#E8D8C4]/30 dark:bg-zinc-900/40 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>4. Propriété intellectuelle</span>
          </div>
          <p className="text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300">
            La marque « Outlys », le domaine <em>outlys.fr</em>, le code source, les logos, interfaces et textes originaux sont la propriété exclusive de l'éditeur. Toute reproduction ou extraction non autorisée est interdite.
          </p>
        </div>
      </div>
    );
  }

  if (activeDoc === 'cgu') {
    return (
      <div className="space-y-4 animate-fade-in">
        {/* 1. Objet */}
        <div className="p-4 rounded-2xl bg-[#E8D8C4]/50 dark:bg-zinc-900/80 border border-[#C7B7A3]/50 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <CheckCircle2 className="w-4 h-4" />
            <span>1. Objet du service</span>
          </div>
          <p className="text-xs sm:text-sm">
            Outlys est une plateforme collaborative destinée à organiser des sorties, week-ends et voyages entre amis (agenda, sondages, discussion, matériel, covoiturage, playlists, galerie photo et partage des frais).
          </p>
        </div>

        {/* 2. Compte, vérification d'e-mail & âge */}
        <div className="p-4 rounded-2xl bg-white/75 dark:bg-zinc-900/60 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-2">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>2. Compte, vérification d'e-mail et majorité numérique</span>
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li>
              <strong>Vérification d'e-mail obligatoire :</strong> toute nouvelle inscription déclenche l'envoi d'un lien de confirmation valable 24 heures afin de valider l'adresse e-mail et protéger la communauté contre les faux comptes.
            </li>
            <li>
              <strong>15 ans et plus :</strong> inscription libre en toute autonomie.
            </li>
            <li>
              <strong>13 et 14 ans :</strong> inscription soumise à la confirmation expresse de l'accord des parents ou représentants légaux.
            </li>
            <li>
              <strong>Moins de 13 ans :</strong> l'inscription est strictement interdite.
            </li>
          </ul>
        </div>

        {/* 3. Invités sans compte */}
        <div className="p-4 rounded-2xl bg-white/75 dark:bg-zinc-900/60 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-1.5">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <Users className="w-4 h-4" />
            <span>3. Invités sans compte</span>
          </div>
          <p className="text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300">
            Un membre peut ajouter un proche sans compte (par son prénom) ou partager un lien RSVP public dédié à un événement. Ce lien affiche uniquement les informations de base de la sortie (titre, date, lieu) pour recueillir la réponse de présence, sans donner accès aux discussions privées ni aux photos du groupe. L'invité pourra ultérieurement rattacher son profil s'il crée un compte Outlys.
          </p>
        </div>

        {/* 4. Modération, signalement & blocage */}
        <div className="p-4 rounded-2xl bg-white/75 dark:bg-zinc-900/60 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-2">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <Flag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>4. Règles de conduite, signalement et blocage</span>
          </div>
          <p className="text-xs sm:text-sm">
            Outlys applique une tolérance zéro envers le harcèlement, les contenus violents, illicites, haineux, le spam, les faux profils et le partage de photos sans consentement.
          </p>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <p>• <strong>Signaler :</strong> chaque événement, message, photo ou profil membre peut être signalé en un clic avec choix du motif. Les signalements sont examinés par notre modération.</p>
            <p>• <strong>Bloquer :</strong> vous pouvez bloquer tout utilisateur à tout moment pour masquer immédiatement ses messages et contenus dans votre interface.</p>
            <p>• <strong>Sanctions :</strong> tout manquement grave entraîne la suppression du contenu et la suspension définitive du compte concerné.</p>
          </div>
        </div>

        {/* 5. Contenus & Responsabilité */}
        <div className="p-4 rounded-2xl bg-[#E8D8C4]/30 dark:bg-zinc-900/40 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-2">
          <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
            <DollarSign className="w-4 h-4" />
            <span>5. Propriété des contenus & Responsabilité</span>
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300">
            <li>
              <strong>Vos contenus vous appartiennent :</strong> vous conservez l'intégralité des droits sur vos photos et messages, utilisés uniquement pour l'affichage au sein de vos groupes privés.
            </li>
            <li>
              <strong>Frais & sorties physiques :</strong> le partage des frais est un outil de calcul indicatif (Outlys n'est pas un prestataire de paiement) et chaque participant demeure responsable du déroulement physique de ses sorties et trajets de covoiturage.
            </li>
          </ul>
        </div>
      </div>
    );
  }

  // activeDoc === 'confidentialite'
  return (
    <div className="space-y-4 animate-fade-in">
      {/* 1. Données collectées */}
      <div className="p-4 rounded-2xl bg-[#E8D8C4]/50 dark:bg-zinc-900/80 border border-[#C7B7A3]/50 dark:border-zinc-800 space-y-2">
        <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
          <Lock className="w-4 h-4" />
          <span>1. Ce que nous collectons (minimisation RGPD)</span>
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
          <li>
            <strong>Compte :</strong> nom d'affichage, @pseudo unique, adresse e-mail, statut de vérification d'e-mail, date de naissance (contrôle majorité numérique) et mot de passe protégé.
          </li>
          <li>
            <strong>Invités sans compte :</strong> uniquement le prénom saisi et la réponse de présence (et éventuelles parts de frais), sans adresse e-mail ni profil public.
          </li>
          <li>
            <strong>Vie du groupe :</strong> événements, tâches, covoiturages, liens de playlists, messages, photos et dépenses partagées.
          </li>
          <li>
            <strong>Sécurité & modération :</strong> signalements soumis, liste personnelle d'utilisateurs bloqués et compteur agrégé de visites journalières (strictement anonyme, sans identifiant individuel ni cookie publicitaire).
          </li>
        </ul>
      </div>

      {/* 2. Conservation */}
      <div className="p-4 rounded-2xl bg-white/75 dark:bg-zinc-900/60 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-1.5">
        <div className="flex items-center gap-2 text-[#6D2932] dark:text-amber-200 font-bold text-xs uppercase tracking-wider">
          <Clock className="w-4 h-4" />
          <span>2. Durées de conservation</span>
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300">
          <li><strong>Compte actif :</strong> données conservées tant que votre compte est actif.</li>
          <li><strong>Jetons de vérification :</strong> expirés automatiquement après 24 heures (ou supprimés dès validation).</li>
          <li><strong>Suppression de compte :</strong> effacement immédiat et définitif de vos données personnelles.</li>
          <li><strong>Inactivité prolongée :</strong> purge automatique des groupes et sorties inactifs au bout de 24 mois.</li>
        </ul>
      </div>

      {/* 3. Zéro pub */}
      <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800/50 space-y-1.5">
        <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-xs uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>3. Zéro publicité, zéro revente de données</span>
        </div>
        <p className="text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
          Vos données ne sont <strong>jamais vendues, louées ni partagées</strong> avec des régies publicitaires ou courtiers de données. Seuls nos sous-traitants techniques strictement nécessaires (hébergement, base de données, envoi d'e-mails transactionnels et temps réel) traitent vos flux de manière chiffrée.
        </p>
      </div>

      {/* 4. Droits RGPD */}
      <div className="p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 space-y-1.5">
        <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-bold text-xs uppercase tracking-wider">
          <Trash2 className="w-4 h-4" />
          <span>4. Vos droits & suppression en un clic</span>
        </div>
        <p className="text-xs sm:text-sm text-red-900 dark:text-red-200">
          Conformément au RGPD (accès, rectification, portabilité, effacement), vous pouvez supprimer votre compte à tout moment depuis <strong>Mon profil</strong> ou écrire à{' '}
          <a href="mailto:contact@outlys.fr" className="underline font-bold">
            contact@outlys.fr
          </a>{' '}
          (réponse sous 30 jours maximum).
        </p>
      </div>
    </div>
  );
};

import base64
import io
import os
import textwrap
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from PIL import Image, ImageDraw, ImageFont
from pydantic import BaseModel, Field

from src.agentic_os.agents.offer_diagnosis import OfferDiagnosisAgent
from src.agentic_os.agents.product_suite import ProductSuiteGenerationAgent
from src.agentic_os.extraction.obstacle_chain import BuyerObstacleChainExtractor
from src.agentic_os.ingestion.contradiction import DecompositionPipeline
from src.agentic_os.ingestion.profiler import ProfilerAgent
from src.agentic_os.retrieval.retriever import MarketEvidenceRetriever
from src.agentic_os.schemas.corpus import OutcomeCategory


class GeneratedAssetResult(BaseModel):
    offer_title: str
    offer_tagline: str
    category: str
    skills_used: List[str] = Field(default_factory=list)
    deliverables: List[str] = Field(default_factory=list)
    prompt_used: str
    prompt_author_model: str
    image_model: str
    generator_backend: str
    file_path: str
    image_data_url: str


class OfferVisualGeneratorAgent:
    """Generates product/offer concept visuals grounded in founder skills & 3-tier offers.

    Uses small Hugging Face models with deterministic fallback:
    1. Prompt enrichment via Ollama `smollm:135m` (HuggingFaceTB/SmolLM-135M) if running locally.
    2. Small HF diffusion image model (`nota-ai/bk-sdm-tiny` / `segmind/tiny-sd`):
       - Tier 1: Local `diffusers` pipeline if installed & enabled (`AGENTIC_OS_LOCAL_DIFFUSERS=1`).
       - Tier 2: Hugging Face Inference API via `huggingface_hub.InferenceClient` when `HF_TOKEN` is set.
       - Tier 3: Deterministic Pillow high-resolution Offer Concept Card PNG renderer (zero-failure fallback).
    """

    DEFAULT_HF_IMAGE_MODEL = "nota-ai/bk-sdm-tiny"
    DEFAULT_SMOLLM_MODEL = "smollm:135m"

    def __init__(self, assets_dir: Optional[Path] = None):
        root = Path(__file__).resolve().parent.parent.parent.parent
        self.assets_dir = assets_dir or (root / "generated_assets")
        self.assets_dir.mkdir(parents=True, exist_ok=True)

    def _synthesize_prompt_with_smollm(
        self,
        offer_title: str,
        offer_tagline: str,
        category: str,
        skills: List[str],
        deliverables: List[str],
    ) -> tuple[str, str]:
        fallback_prompt = (
            f"Clean minimalist SaaS product architecture visual for '{offer_title}' in {category.lower().replace('_', ' ')}, "
            f"featuring technical workflow nodes for {', '.join(skills[:4]) or 'automation'}, "
            f"warm parchment cream and terracotta palette, crisp editorial typography aesthetic, studio lighting."
        )
        ollama_url = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")
        model = os.environ.get("AGENTIC_OS_SMOLLM_MODEL", self.DEFAULT_SMOLLM_MODEL)
        instruction = (
            f"Write one concise 35-word image generation prompt for a startup product visual.\n"
            f"Offer: {offer_title}\n"
            f"Tagline: {offer_tagline}\n"
            f"Skills: {', '.join(skills[:5])}\n"
            f"Deliverables: {', '.join(deliverables[:2])}\n"
            f"Style: minimal warm editorial tech illustration. Output prompt text only:"
        )
        try:
            with httpx.Client(timeout=4.0) as client:
                resp = client.post(
                    f"{ollama_url}/api/generate",
                    json={
                        "model": model,
                        "prompt": instruction,
                        "stream": False,
                        "options": {"temperature": 0.3, "num_predict": 70},
                    },
                )
                if resp.status_code == 200:
                    text = resp.json().get("response", "").strip()
                    if len(text) >= 15:
                        return text[:320], f"Ollama/{model} (HuggingFaceTB/SmolLM-135M)"
        except Exception:
            pass
        return fallback_prompt, "Deterministic prompt synthesizer (SmolLM fallback)"

    def _try_local_diffusers(self, prompt: str, model_id: str) -> Optional[Image.Image]:
        if os.environ.get("AGENTIC_OS_LOCAL_DIFFUSERS") != "1":
            return None
        try:
            import torch
            from diffusers import DiffusionPipeline

            device = "cuda" if torch.cuda.is_available() else "cpu"
            dtype = torch.float16 if device == "cuda" else torch.float32
            pipe = DiffusionPipeline.from_pretrained(model_id, torch_dtype=dtype)
            pipe = pipe.to(device)
            image = pipe(prompt, num_inference_steps=15, width=512, height=512).images[0]
            return image
        except Exception:
            return None

    def _try_hf_inference(self, prompt: str, model_id: str) -> Optional[Image.Image]:
        hf_token = os.environ.get("HF_TOKEN") or os.environ.get("HUGGINGFACE_HUB_TOKEN")
        if not hf_token:
            return None
        try:
            from huggingface_hub import InferenceClient

            client = InferenceClient(model=model_id, token=hf_token, timeout=30.0)
            image = client.text_to_image(prompt)
            return image
        except Exception:
            return None

    def _load_font(self, size: int, bold: bool = False) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
        candidates = (
            ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"]
            if bold
            else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"]
        )
        for path in candidates:
            if Path(path).exists():
                try:
                    return ImageFont.truetype(path, size=size)
                except Exception:
                    pass
        return ImageFont.load_default()

    def _render_concept_card(
        self,
        offer_title: str,
        offer_tagline: str,
        category: str,
        price_point: float,
        delivery_hours: float,
        skills: List[str],
        deliverables: List[str],
        bottleneck: str,
        prompt_used: str,
    ) -> Image.Image:
        width, height = 1024, 640
        img = Image.new("RGB", (width, height), color=(250, 248, 247))
        draw = ImageDraw.Draw(img)

        # Warm editorial surface & header accent bar
        draw.rounded_rectangle([24, 24, width - 24, height - 24], radius=24, fill=(255, 253, 251), outline=(229, 221, 218), width=2)
        draw.rounded_rectangle([48, 48, width - 48, 132], radius=16, fill=(251, 236, 228), outline=(237, 209, 191), width=1)

        font_kicker = self._load_font(18, bold=True)
        font_title = self._load_font(34, bold=True)
        font_body = self._load_font(20, bold=False)
        font_small = self._load_font(16, bold=False)
        font_pill = self._load_font(17, bold=True)

        cat_label = category.replace("_", " ").title()
        draw.text((72, 66), f"AGENTIC OS OFFER CONCEPT  |  {cat_label.upper()}", fill=(134, 64, 76), font=font_kicker)
        price_text = f"${price_point:,.0f}  |  {delivery_hours:.1f}h delivery"
        draw.text((72, 95), f"Pricing & Delivery: {price_text}   |   Solves: {bottleneck}", fill=(98, 92, 89), font=font_small)

        # Main offer title (wrapped)
        y = 156
        for line in textwrap.wrap(offer_title, width=42)[:2]:
            draw.text((54, y), line, fill=(25, 23, 23), font=font_title)
            y += 42

        # Tagline
        y += 6
        for line in textwrap.wrap(offer_tagline, width=72)[:2]:
            draw.text((54, y), line, fill=(92, 82, 78), font=font_body)
            y += 28

        # Deliverables panel (left) & Skills panel (right)
        panel_top = 290
        draw.rounded_rectangle([54, panel_top, 600, 498], radius=14, fill=(250, 245, 242), outline=(234, 221, 214), width=1)
        draw.text((74, panel_top + 16), "CORE ASSET DELIVERABLES", fill=(134, 64, 76), font=font_kicker)
        dy = panel_top + 48
        for idx, item in enumerate(deliverables[:4], start=1):
            wrapped = textwrap.wrap(f"{idx}. {item}", width=48)[:2]
            for wline in wrapped:
                draw.text((74, dy), wline, fill=(42, 36, 34), font=font_small)
                dy += 22
            dy += 6

        draw.rounded_rectangle([620, panel_top, width - 54, 498], radius=14, fill=(244, 238, 233), outline=(228, 216, 208), width=1)
        draw.text((640, panel_top + 16), "FOUNDER SKILL STACK", fill=(134, 64, 76), font=font_kicker)
        px, py = 640, panel_top + 52
        for skill in skills[:8]:
            label = skill.strip()
            if not label:
                continue
            pill_w = min(max(len(label) * 11 + 26, 78), 290)
            if px + pill_w > width - 70:
                px = 640
                py += 40
            if py > 460:
                break
            draw.rounded_rectangle([px, py, px + pill_w, py + 30], radius=8, fill=(255, 253, 251), outline=(215, 200, 192), width=1)
            draw.text((px + 12, py + 5), label[:22], fill=(25, 23, 23), font=font_pill)
            px += pill_w + 10

        # Prompt footer bar
        draw.rounded_rectangle([54, 518, width - 54, height - 46], radius=12, fill=(33, 27, 26))
        draw.text((72, 530), "PROMPT:", fill=(251, 214, 199), font=font_small)
        p_y = 552
        for line in textwrap.wrap(prompt_used, width=96)[:2]:
            draw.text((72, p_y), line, fill=(240, 232, 228), font=font_small)
            p_y += 20

        return img

    def generate(
        self,
        founder_name: str = "Founder",
        bio: str = "Software engineer",
        skills_text: str = "python, fastapi, n8n",
        category: str = "WORKFLOW_AUTOMATION",
        prompt_override: Optional[str] = None,
    ) -> GeneratedAssetResult:
        try:
            cat = OutcomeCategory(category)
        except ValueError:
            cat = OutcomeCategory.WORKFLOW_AUTOMATION

        profiler = ProfilerAgent()
        decomp = DecompositionPipeline()
        retriever = MarketEvidenceRetriever()
        extractor = BuyerObstacleChainExtractor()
        offer_agent = OfferDiagnosisAgent()
        suite_agent = ProductSuiteGenerationAgent()

        prof = profiler.parse_profile(founder_name=founder_name, bio=bio, skills_text=skills_text)
        decomposition = decomp.process(prof)
        snippets = retriever.retrieve_for_category(cat)
        chain = extractor.extract_chain(cat, snippets)
        intersection = decomposition.intersections[0] if decomposition.intersections else None

        diag = offer_agent.diagnose_offer(cat.value, chain, intersection)
        suite = suite_agent.generate_suite(cat.value, chain, intersection)

        skills = [cap.name for cap in prof.capabilities] or [s.strip() for s in skills_text.split(",") if s.strip()]
        core = suite.core_offer

        if prompt_override and prompt_override.strip():
            prompt_used = prompt_override.strip()
            prompt_author = "User prompt override"
        else:
            prompt_used, prompt_author = self._synthesize_prompt_with_smollm(
                offer_title=core.title,
                offer_tagline=core.tagline,
                category=cat.value,
                skills=skills,
                deliverables=core.deliverables,
            )

        hf_model = os.environ.get("AGENTIC_OS_HF_IMAGE_MODEL", self.DEFAULT_HF_IMAGE_MODEL)
        backend = "pillow-offer-concept-card"
        image_model = f"HuggingFaceTB/SmolLM-135M + {backend}"

        pil_image = self._try_local_diffusers(prompt_used, hf_model)
        if pil_image is not None:
            backend = "local-diffusers"
            image_model = hf_model
        else:
            pil_image = self._try_hf_inference(prompt_used, hf_model)
            if pil_image is not None:
                backend = "huggingface-inference-api"
                image_model = hf_model
            else:
                pil_image = self._render_concept_card(
                    offer_title=core.title,
                    offer_tagline=core.tagline,
                    category=cat.value,
                    price_point=core.price_point_usd,
                    delivery_hours=core.target_delivery_hours,
                    skills=skills,
                    deliverables=core.deliverables,
                    bottleneck=diag.bottleneck_dimension.replace("_", " ").title(),
                    prompt_used=prompt_used,
                )

        ts = int(time.time() * 1000)
        filename = f"offer_asset_{cat.value.lower()}_{ts}.png"
        out_path = self.assets_dir / filename
        pil_image.save(out_path, format="PNG")

        buf = io.BytesIO()
        pil_image.save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")

        return GeneratedAssetResult(
            offer_title=core.title,
            offer_tagline=core.tagline,
            category=cat.value,
            skills_used=skills,
            deliverables=core.deliverables,
            prompt_used=prompt_used,
            prompt_author_model=prompt_author,
            image_model=image_model,
            generator_backend=backend,
            file_path=str(out_path),
            image_data_url=f"data:image/png;base64,{b64}",
        )

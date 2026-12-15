"use client";
import { FadeIn } from "@/lib/course/utils.tsx";
import {
  ArrowRight,
  BaggageClaim,
  Banknote,
  ChevronRight,
  CreditCard,
  MapPin,
  Truck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { couponStorage } from "@/lib/coupon/couponStorage";
import { apiClient } from "../../../../lib/api/client";
import {
  rememberCheckoutOrder,
  checkoutRequestKey,
  type CheckoutQuote,
} from "@/lib/course/checkout";
import { checkoutDataStorage } from "../../../../lib/storage/courseDraftStorage";
import { useSessionContext } from "../../../contexts/SessionContext";

// NOTE: adjust these import paths to wherever your three JSON files actually live.
import districtsData from "@/lib/bd-division-district/districts.json";
import divisionsData from "@/lib/bd-division-district/divisions.json";
import upazilasData from "@/lib/bd-division-district/upazilas.json";

// IDs match the Bangladesh location JSON used by this form. Tejgaon Circle is
// treated as Dhaka city; other Dhaka-district upazilas use the suburban rate.
const DHAKA_DISTRICT_ID = "1";
// Bangladeshi mobile: 01XXXXXXXXX, optionally prefixed with 88 or +88 (same rule as the API).
const BD_MOBILE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;
const TEJGAON_CIRCLE_UPAZILA_ID = "6";

type Division = { id: string; name: string; bn_name: string };
type District = { id: string; division_id: string; name: string; bn_name: string };
// Assumed shape — adjust the key name (e.g. to "districtId") if your upazilas.json differs.
type Upazila = { id: string; district_id: string; name: string; bn_name: string };

const divisions = divisionsData as Division[];
const districts = districtsData as District[];
const upazilas = upazilasData as Upazila[];

type OrderSummary = {
  items: {
    products: {
      id: string;
      title: string;
      thumbnailUrl: string;
      category?: string;
      weight: number;
      stock?: number;
      approvedPrice: number;
    }[];
    books: {
      id: string;
      title: string;
      thumbnailUrl: string;
      category: string | undefined;
      weight: number;
      physicalRegularPrice: number | null;
      physicalSalePrice: number | null;
      digitalRegularPrice: number | null;
      digitalSalePrice: number | null;
      hasDigital?: boolean;
      stock?: number | null;
    }[];
    courses: {
      id: string;
      title: string;
      category?: string;
      discountPrice?: number;
      originalPrice: number;
      thumbnailUrl?: string;
    }[];
  };
  quantities: {
    products: { productId: string; quantity: number }[];
    courses: { courseId: string; quantity: number }[];
    books: { bookId: string; quantity: number; format: string }[];
  };
  subtotal: number;
};

type StockIssue = {
  bookId: string;
  title: string;
  requested: number;
  available: number;
};

export default function CheckoutPage() {
  const [paymentMethod, setPaymentMethod] = useState<"CASH_ON_DELIVERY" | "ONLINE_PAYMENT">(
    "ONLINE_PAYMENT",
  );
  const router = useRouter();
  const { user } = useSessionContext();

  const searchParams = useSearchParams();
  const isCart = searchParams.get("isCart");
  const bookId = searchParams.get("bookId");
  const format = searchParams.get("format");
  const courseId = searchParams.get("courseId");
  const bundleIdParam = searchParams.get("bundleId");
  // Instructor bundles in this checkout. The server re-prices their items.
  const [bundleIds, setBundleIds] = useState<string[]>([]);
  // Couriers an admin has turned on and not paused; the buyer picks one for physical items.
  const [couriers, setCouriers] = useState<{ courier: string; label: string }[] | null>(null);
  const [selectedCourier, setSelectedCourier] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteError, setQuoteError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [quoteRevision, setQuoteRevision] = useState(0);
  // Coupon code carried over from the cart (or typed here). The server
  // validates it and works out the discount in the checkout quote.
  const [couponCode, setCouponCode] = useState("");
  const [couponInput, setCouponInput] = useState("");
  useEffect(() => {
    const saved = couponStorage.get();
    if (saved) {
      setCouponCode(saved);
      setCouponInput(saved);
    }
  }, []);
  const [orderSummary, setOrderSummary] = useState<OrderSummary>({
    items: { books: [], courses: [], products: [] },
    quantities: { courses: [], books: [], products: [] },
    subtotal: 0,
  });

  // Delivery Form State (location is now selected via division/district/upazila,
  // deliveryArea is DERIVED, not chosen manually — see `deliveryArea` below)
  const [shippingDetails, setShippingDetails] = useState({
    fullName: "",
    phoneNumber: "",
    addressLine: "",
    postalCode: "",
    divisionId: "",
    districtId: "",
    upazilaId: "",
  });

  // Mobile number for the payment gateway, asked only when the API says none is
  // on file (e.g. one-tap Google users buying a course). Saved to their profile.
  const [contactPhone, setContactPhone] = useState("");

  // Stock check state
  const [stockIssues, setStockIssues] = useState<StockIssue[]>([]);
  const [isCheckingStock, setIsCheckingStock] = useState(false);
  const [stockCheckError, setStockCheckError] = useState<string | null>(null);
  const [shippingQuote, setShippingQuote] = useState(0);
  const [isLoadingShippingQuote, setIsLoadingShippingQuote] = useState(false);

  useEffect(() => {
    async function fetchOrderSummary() {
      // 1. Cart Checkout
      if (isCart) {
        try {
          const storedCheckoutData = checkoutDataStorage.get<OrderSummary>();
          if (storedCheckoutData) {
            const normalizedBooks = storedCheckoutData.items.books.map(book => ({
              ...book,
              physicalRegularPrice:
                book.physicalRegularPrice === null ? null : Number(book.physicalRegularPrice),
              digitalRegularPrice:
                book.digitalRegularPrice === null ? null : Number(book.digitalRegularPrice),
              physicalSalePrice:
                book.physicalSalePrice === null ? null : Number(book.physicalSalePrice),
              digitalSalePrice:
                book.digitalSalePrice === null ? null : Number(book.digitalSalePrice),
              weight: Number(book.weight),
              stock: book.stock === undefined || book.stock === null ? null : Number(book.stock),
            }));

            const normalizedCourses = storedCheckoutData.items.courses.map(course => ({
              ...course,
              originalPrice: Number(course.originalPrice),
              discountPrice:
                course.discountPrice == null ? undefined : Number(course.discountPrice),
            }));

            const normalizedBookQuantities = storedCheckoutData.quantities.books.map(item => ({
              ...item,
              quantity: Number(item.quantity),
            }));

            const normalizedCourseQuantities = storedCheckoutData.quantities.courses.map(item => ({
              ...item,
              quantity: Number(item.quantity),
            }));

            setOrderSummary(prev => ({
              ...prev,
              items: {
                ...prev.items,
                products: (storedCheckoutData.items.products || []).map(product => ({
                  ...product,
                  weight: Number(product.weight),
                  approvedPrice: Number(product.approvedPrice),
                })),
                books: normalizedBooks,
                courses: normalizedCourses,
              },
              quantities: {
                ...prev.quantities,
                products: storedCheckoutData.quantities.products || [],
                books: normalizedBookQuantities,
                courses: normalizedCourseQuantities,
              },
              subtotal: Number(storedCheckoutData.subtotal),
            }));
          }
        } catch (error) {
          console.error("Failed to retrieve checkout data from storage:", error);
        }
        return;
      }

      // 2. Bundle purchase: all of the bundle's courses and e-books, or a
      //    seller's product combo (exact quantities), at the bundle price.
      if (bundleIdParam) {
        const response = await apiClient.get<{
          bundle: { id: string; title: string; price: number };
          courses: OrderSummary["items"]["courses"];
          books: OrderSummary["items"]["books"];
          products?: (OrderSummary["items"]["products"][number] & { quantity: number })[];
        }>(`/bundle/checkout/${encodeURIComponent(bundleIdParam)}`);
        if (response.success && response.data) {
          const { bundle, courses, books } = response.data;
          const comboProducts = response.data.products ?? [];
          setBundleIds([bundle.id]);
          setOrderSummary(prev => ({
            ...prev,
            items: {
              products: comboProducts.map(({ quantity: _quantity, ...product }) => product),
              courses,
              books,
            },
            quantities: {
              products: comboProducts.map(product => ({
                productId: product.id,
                quantity: product.quantity,
              })),
              courses: courses.map(course => ({ courseId: course.id, quantity: 1 })),
              books: books.map(book => ({ bookId: book.id, quantity: 1, format: "EBOOK" })),
            },
            subtotal: Number(bundle.price),
          }));
        } else {
          setCheckoutError(response.message ?? "This bundle is not available.");
        }
        return;
      }

      // 3. Direct Book Purchase
      if (bookId && format) {
        try {
          const response = await apiClient.get<OrderSummary["items"]["books"][0]>(
            `/book/user/checkout/${bookId}?format=${format}`,
          );

          if (response.success && response.data) {
            const book = response.data;
            const isPhysical = format === "PHYSICAL";

            // Determine pricing based on selected format
            const itemPrice = isPhysical
              ? (book.physicalSalePrice ?? book.physicalRegularPrice ?? 0)
              : (book.digitalSalePrice ?? book.digitalRegularPrice ?? 0);

            // Build quantity entries: Include both formats if physical is chosen AND book has digital available
            const bookQuantities = [
              {
                bookId: book.id,
                quantity: 1,
                format: format as string,
              },
            ];

            if (isPhysical && book.hasDigital) {
              bookQuantities.push({
                bookId: book.id,
                quantity: 1,
                format: "EBOOK",
              });
            }

            setOrderSummary(prev => ({
              ...prev,
              items: {
                ...prev.items,
                products: [],
                courses: [],
                books: [
                  {
                    ...book,
                    physicalRegularPrice: Number(book.physicalRegularPrice),
                    digitalRegularPrice: Number(book.digitalRegularPrice),
                    physicalSalePrice: Number(book.physicalSalePrice),
                    digitalSalePrice: Number(book.digitalSalePrice),
                    weight: Number(book.weight),
                    stock:
                      book.stock === undefined || book.stock === null ? null : Number(book.stock),
                  },
                ],
              },
              quantities: {
                ...prev.quantities,
                products: [],
                courses: [],
                books: bookQuantities,
              },
              subtotal: Number(itemPrice),
            }));
          } else {
            console.error("Failed to fetch book order summary:", response.errors);
          }
        } catch (error) {
          console.error("Error fetching book order summary:", error);
        }
        return;
      }

      // 4. Direct Course Purchase
      if (courseId) {
        try {
          const response = await apiClient.get<{
            id: string;
            title: string;
            category?: string;
            discountPrice?: number;
            originalPrice: number;
            thumbnailUrl?: string;
          }>(`/course/user/checkout/${courseId}`);

          if (response.success && response.data) {
            const course = response.data;
            const coursePrice = Number(course.discountPrice ?? course.originalPrice ?? 0);

            setOrderSummary(prev => ({
              ...prev,
              items: {
                ...prev.items,
                products: [],
                books: [],
                courses: [
                  {
                    ...course,
                    originalPrice: Number(course.originalPrice),
                    discountPrice:
                      course.discountPrice == null ? undefined : Number(course.discountPrice),
                  },
                ],
              },
              quantities: {
                ...prev.quantities,
                products: [],
                courses: [{ courseId: course.id, quantity: 1 }],
                books: [],
              },
              subtotal: coursePrice,
            }));
          } else {
            console.error("Failed to fetch course order summary:", response.errors);
          }
        } catch (error) {
          console.error("Error fetching course order summary:", error);
        }
      }
    }

    fetchOrderSummary();
  }, [isCart, bookId, format, courseId, bundleIdParam]);

  const targetBooks = orderSummary?.quantities?.books || [];
  const hasPhysicalBook =
    targetBooks.some((book: any) => book.format === "PHYSICAL") ||
    orderSummary.quantities.products.length > 0;

  const extraWeightCharge =
    hasPhysicalBook && shippingQuote > 0 ? Math.max(0, shippingQuote - 100) : 0;
  // ---- Stock verification ----
  // Re-checks live stock for every physical book in the order. Runs once the
  // order summary is loaded, and again right before final submission so a
  // book that sold out between page-load and checkout click still gets caught.
  async function verifyPhysicalStock(): Promise<StockIssue[]> {
    const physicalEntries = targetBooks.filter(b => b.format === "PHYSICAL");
    if (physicalEntries.length === 0) {
      setStockIssues([]);
      return [];
    }

    setIsCheckingStock(true);
    setStockCheckError(null);
    try {
      const results = await Promise.all(
        physicalEntries.map(async entry => {
          const bookMeta = orderSummary.items.books.find(b => b.id === entry.bookId);
          try {
            const res = await apiClient.get<{ stock?: number | null }>(
              `/book/user/checkout/${entry.bookId}?format=PHYSICAL`,
            );

            const available =
              res.success && res.data && res.data.stock !== undefined
                ? Number(res.data.stock ?? 0)
                : null;

            if (available === null)
              setStockCheckError(
                `${res.message ?? "Stock quantity was not returned"} (Book ID: ${orderSummary.items.books.find(b => b.id === entry.bookId)?.title ?? entry.bookId})`,
              );

            if (available !== null && available < entry.quantity) {
              return {
                bookId: entry.bookId,
                title: bookMeta?.title || "This book",
                requested: entry.quantity,
                available,
              } as StockIssue;
            }
            return null;
          } catch (err) {
            console.error(`Failed to verify stock for book ${entry.bookId}:`, err);
            throw err;
          }
        }),
      );

      const issues = results.filter((r): r is StockIssue => r !== null);
      setStockIssues(issues);
      return issues;
    } catch (error) {
      console.error("Stock verification failed:", error);
      setStockCheckError("Couldn't verify book stock right now. Please try again.");
      throw error;
    } finally {
      setIsCheckingStock(false);
    }
  }

  // Run an initial stock check once we know which physical books are in the order.
  useEffect(() => {
    if (hasPhysicalBook) {
      void verifyPhysicalStock().catch(() => undefined);
    } else {
      setStockIssues([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPhysicalBook, orderSummary.items.books.length]);

  // ---- Location cascading ----
  const filteredDistricts = useMemo(
    () => districts.filter(d => d.division_id === shippingDetails.divisionId),
    [shippingDetails.divisionId],
  );

  const filteredUpazilas = useMemo(
    () => upazilas.filter(u => u.district_id === shippingDetails.districtId),
    [shippingDetails.districtId],
  );

  const selectedDistrict = useMemo(
    () => districts.find(d => d.id === shippingDetails.districtId) || null,
    [shippingDetails.districtId],
  );

  // Auto-derived delivery area — no manual toggle needed.
  const deliveryArea: "" | "INSIDE_DHAKA" | "DHAKA_SUBURBAN" | "OUTSIDE_DHAKA" =
    !shippingDetails.districtId || !shippingDetails.upazilaId
      ? ""
      : shippingDetails.districtId !== DHAKA_DISTRICT_ID
        ? "OUTSIDE_DHAKA"
        : shippingDetails.upazilaId === TEJGAON_CIRCLE_UPAZILA_ID
          ? "INSIDE_DHAKA"
          : "DHAKA_SUBURBAN";

  const totalPhysicalWeight =
    orderSummary.items.books.reduce((total, book) => {
      const quantityMeta = targetBooks.find(item => item.bookId === book.id);
      if (quantityMeta?.format !== "PHYSICAL") return total;
      return total + Number(book.weight || 0) * (quantityMeta.quantity || 1);
    }, 0) +
    orderSummary.items.products.reduce(
      (total, product) =>
        total +
        (Number(product.weight) / 1000) *
          (orderSummary.quantities.products.find(row => row.productId === product.id)?.quantity ||
            0),
      0,
    );

  useEffect(() => {
    if (!hasPhysicalBook || !shippingDetails.districtId || !shippingDetails.upazilaId) {
      setShippingQuote(0);
      return;
    }
    let cancelled = false;
    setIsLoadingShippingQuote(true);
    void apiClient
      .get<{ shippingCost: number }>(
        `/order/shipping-quote?districtId=${encodeURIComponent(shippingDetails.districtId)}&upazilaId=${encodeURIComponent(shippingDetails.upazilaId)}&weight=${totalPhysicalWeight}`,
      )
      .then(response => {
        if (!cancelled && response.success && response.data) {
          setShippingQuote(Number(response.data.shippingCost));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingShippingQuote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasPhysicalBook, shippingDetails.districtId, shippingDetails.upazilaId, totalPhysicalWeight]);

  const shippingCost = quote?.shippingCost ?? shippingQuote;
  const grandTotal = quote?.total ?? Number(orderSummary.subtotal || 0) + shippingCost;
  const noPaymentRequired = Boolean(quote && !quote.needsShipping && quote.total === 0);

  // Validate form requirements
  const isFormValid =
    !hasPhysicalBook ||
    (shippingDetails.fullName.trim() !== "" &&
      shippingDetails.phoneNumber.trim() !== "" &&
      shippingDetails.addressLine.trim() !== "" &&
      shippingDetails.postalCode.trim() !== "" &&
      shippingDetails.divisionId !== "" &&
      shippingDetails.districtId !== "" &&
      shippingDetails.upazilaId !== "");

  const requestShipping =
    hasPhysicalBook && isFormValid
      ? {
          fullName: shippingDetails.fullName,
          phoneNumber: shippingDetails.phoneNumber,
          addressLine: shippingDetails.addressLine,
          postalCode: shippingDetails.postalCode,
          division: divisions.find(item => item.id === shippingDetails.divisionId),
          district: selectedDistrict,
          upazila: upazilas.find(item => item.id === shippingDetails.upazilaId),
        }
      : null;
  const quotePayload = JSON.stringify({
    paymentMethod: "ONLINE_PAYMENT",
    shippingDetails: requestShipping,
    orderSummary,
    ...(couponCode ? { couponCode } : {}),
    ...(bundleIds.length ? { bundleIds } : {}),
  });
  useEffect(() => {
    let stale = false;
    setQuote(null);
    setQuoteError("");
    setQuoteLoading(true);
    if (
      !user ||
      (!orderSummary.items.courses.length &&
        !orderSummary.items.books.length &&
        !orderSummary.items.products.length)
    ) {
      setQuoteLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      void apiClient
        .post<CheckoutQuote>("/order/checkout-quote", JSON.parse(quotePayload))
        .then(response => {
          if (stale) return;
          setQuoteLoading(false);
          if (response.success && response.data) setQuote(response.data);
          else
            setQuoteError(
              response.message ?? "The checkout total could not be verified. Please retry.",
            );
        });
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [quotePayload, user?.id, quoteRevision]);

  const needsContactPhone = Boolean(quote?.needsContactPhone);
  const normalizedContactPhone = contactPhone.replace(/[\s-]/g, "");
  const contactPhoneValid = BD_MOBILE_REGEX.test(normalizedContactPhone);

  const canCheckout =
    Boolean(user && quote && !quote.needsShipping && !quoteLoading && !quoteError) &&
    isFormValid &&
    (!needsContactPhone || contactPhoneValid) &&
    stockIssues.length === 0 &&
    !isCheckingStock &&
    !stockCheckError &&
    !isLoadingShippingQuote;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    setShippingDetails(prev => {
      if (name === "divisionId") {
        // Reset downstream selections when the division changes
        return { ...prev, divisionId: value, districtId: "", upazilaId: "" };
      }
      if (name === "districtId") {
        return { ...prev, districtId: value, upazilaId: "" };
      }
      return { ...prev, [name]: value };
    });
  };

  useEffect(() => {
    if (!hasPhysicalBook || couriers) return;
    void apiClient.get<{ courier: string; label: string }[]>("/order/couriers").then(r => {
      const list = r.success && r.data ? r.data : [];
      setCouriers(list);
      setSelectedCourier(current => current || list[0]?.courier || "");
    });
  }, [hasPhysicalBook, couriers]);

  const handleCheckout = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!canCheckout || !quote || submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    setCheckoutError("");
    try {
      if (hasPhysicalBook && (await verifyPhysicalStock()).length) return;
      const fresh = await apiClient.post<CheckoutQuote>(
        "/order/checkout-quote",
        JSON.parse(quotePayload),
      );
      if (!fresh.success || !fresh.data) {
        setQuoteError(fresh.message ?? "Refresh checkout before ordering.");
        return;
      }
      setQuote(fresh.data);
      if (fresh.data.total !== quote.total) {
        setCheckoutError(
          "Your order total has changed. Review the updated total, then confirm again.",
        );
        return;
      }
      const checkoutPayload = {
        ...JSON.parse(quotePayload),
        paymentMethod: noPaymentRequired ? "ONLINE_PAYMENT" : paymentMethod,
        expectedTotal: fresh.data.total,
        ...(hasPhysicalBook && selectedCourier ? { courier: selectedCourier } : {}),
        ...(fresh.data.needsContactPhone ? { contactPhone: normalizedContactPhone } : {}),
      };
      const checkoutRequestId = checkoutRequestKey(user.id, checkoutPayload);
      const response = await apiClient.post<{
        gatewayUrl?: string;
        orderId: string;
        paymentType:
          | "NO_PAYMENT_REQUIRED"
          | "CASH_ON_DELIVERY"
          | "ONLINE_PAYMENT"
          | "ORDER_COMPLETED"
          | "PROCESSING";
        confirmationUrl?: string;
        message?: string;
      }>("/order/checkout", { ...checkoutPayload, checkoutRequestId });
      if (!response.success || !response.data) {
        setCheckoutError(
          response.message ?? "Checkout could not complete. Your cart is kept. Please retry.",
        );
        return;
      }
      rememberCheckoutOrder(response.data.orderId);
      couponStorage.clear();
      if (response.data.gatewayUrl && response.data.paymentType === "ONLINE_PAYMENT") {
        window.location.assign(response.data.gatewayUrl);
      } else {
        router.replace(`/checkout/complete/${encodeURIComponent(response.data.orderId)}`);
      }
    } catch {
      setCheckoutError("Checkout could not complete. Check your connection and try again.");
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  const paymentMethods = [
    {
      id: "CASH_ON_DELIVERY" as const,
      icon: Banknote,
      label: "Cash on Delivery",
      description: orderSummary.items.courses.length
        ? "Use online payment when courses are included"
        : hasPhysicalBook
          ? "Pay when your order arrives"
          : "Available for physical items",
      disabled: !hasPhysicalBook || orderSummary.items.courses.length > 0,
    },
    {
      id: "ONLINE_PAYMENT" as const,
      icon: CreditCard,
      label: "Online Payment",
      description: "Pay securely through the gateway",
      disabled: false,
    },
  ];

  useEffect(() => {
    if (orderSummary.items.courses.length || !hasPhysicalBook) setPaymentMethod("ONLINE_PAYMENT");
  }, [hasPhysicalBook, orderSummary.items.courses.length]);

  if (!orderSummary) {
    return <p className='text-center py-12'>Loading checkout information...</p>;
  }

  return (
    <div className='min-h-screen bg-linear-to-br from-orange-50 via-purple-50 to-blue-50'>
      <header className='bg-white shadow-sm animate-slide-down'>
        <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6'>
          <div className='flex gap-3'>
            <BaggageClaim className='w-5 h-5 text-orange' />
            <FadeIn>
              <nav className='flex items-center gap-2 text-sm text-gray-600 overflow-x-auto'>
                <Link href='/' className='hover:text-orange transition-colors whitespace-nowrap'>
                  Home
                </Link>
                <ChevronRight className='w-3 h-3 sm:w-4 sm:h-4 shrink-0' />
                <p className='text-sm text-orange'>Checkout</p>
              </nav>
            </FadeIn>
          </div>
        </div>
      </header>

      <main className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8'>
        <h2 className='text-xl font-semibold text-navy mb-2'>Checkout</h2>
        <hr className='text-muted py-4' />
        <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
          {/* Left Section - Billing & Payment */}
          <div className='lg:col-span-2 space-y-6'>
            <div
              className='bg-white rounded-lg shadow-md p-6 sm:p-8 animate-fade-in'
              style={{ animationDelay: "50ms" }}
            >
              <h2 className='text-lg font-bold text-navy mb-4'>Review Your Order</h2>
              <div className='divide-y divide-gray-100 max-h-100 overflow-y-auto pr-2'>
                {orderSummary.items.products.map(product => {
                  const quantity =
                    orderSummary.quantities.products.find(row => row.productId === product.id)
                      ?.quantity || 1;
                  const line = quote?.items.find(row => row.productId === product.id);
                  return (
                    <div key={product.id} className='flex items-center gap-4 py-4'>
                      {product.thumbnailUrl && (
                        <img
                          src={product.thumbnailUrl}
                          alt={product.title}
                          className='h-16 w-16 shrink-0 rounded object-cover'
                        />
                      )}
                      <div className='min-w-0 flex-1'>
                        <p className='text-xs text-orange-700'>Physical product</p>
                        <h3 className='text-sm font-semibold text-slate-900'>{product.title}</h3>
                        <p className='text-xs text-slate-500'>Sold and shipped by Aloskill</p>
                      </div>
                      <span className='text-sm text-slate-600'>Qty {quantity}</span>
                      <span className='text-sm font-semibold text-orange-700'>
                        ৳{Number(line?.price ?? product.approvedPrice * quantity).toFixed(2)}
                      </span>
                    </div>
                  );
                })}
                {/* Loop Through Courses */}
                {orderSummary?.items.courses?.map((item: any) => (
                  <div key={item.id} className='flex gap-4 py-4 items-center justify-between group'>
                    <div className='flex gap-4 items-center flex-1 min-w-0'>
                      <div className='relative w-16 h-16 shrink-0 bg-gray-100 rounded-lg overflow-hidden'>
                        <Image
                          fill
                          sizes='64px'
                          src={
                            item.thumbnailUrl
                              ? encodeURI(item.thumbnailUrl)
                              : "/placeholder-course.png"
                          }
                          alt={item.title}
                          className='object-cover'
                        />
                      </div>
                      <div className='flex-1 min-w-0'>
                        <div className='flex gap-2 items-center mb-1'>
                          <span className='inline-block text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-medium uppercase tracking-wider'>
                            Course
                          </span>
                        </div>
                        <h3 className='text-sm font-medium text-navy line-clamp-1'>
                          {item.title}
                        </h3>
                        <p className='text-xs text-muted mt-0.5'>{item.category || "General"}</p>
                      </div>
                    </div>

                    <div className='text-center px-4 w-16 shrink-0'>
                      <span className='text-xs text-muted block uppercase font-medium'>
                        Qty
                      </span>
                      <span className='text-sm font-semibold text-navy'>1</span>
                    </div>

                    <div className='text-right shrink-0 w-24'>
                      <p className='text-sm font-semibold text-[#DA7C36]'>
                        ৳
                        {Number(
                          quote?.items.find(line => line.courseId === item.id)?.price ??
                            item.discountPrice ??
                            item.originalPrice,
                        ).toFixed(2)}
                      </p>
                      {item.discountPrice && (
                        <p className='text-xs text-muted line-through'>৳{item.originalPrice}</p>
                      )}
                    </div>
                  </div>
                ))}

                {/* Loop Through Books */}
                {orderSummary?.items.books?.map((item: any) => {
                  // Find all format entries matching this book ID
                  const bookQuantities =
                    orderSummary?.quantities?.books?.filter(b => b.bookId === item.id) || [];

                  const hasPhysicalInQuantities = bookQuantities.some(b => b.format === "PHYSICAL");
                  const hasEbookInQuantities = bookQuantities.some(b => b.format === "EBOOK");

                  // Both formats stored -> prioritize PHYSICAL display and grant FREE E-Book
                  const hasBothFormats = hasPhysicalInQuantities && hasEbookInQuantities;

                  // Render as Physical if explicitly selected or if both are present
                  const isPhysical =
                    hasPhysicalInQuantities || (hasBothFormats && !hasEbookInQuantities);

                  // Free E-Book badge and $0 pricing ONLY show when both formats are present in storage
                  const showFreeEBook = isPhysical && hasBothFormats;

                  // Retrieve total or primary selected quantity
                  const primaryQuantity =
                    bookQuantities.find(b => b.format === (isPhysical ? "PHYSICAL" : "EBOOK"))
                      ?.quantity || 1;

                  const stockIssue = isPhysical
                    ? stockIssues.find(issue => issue.bookId === item.id)
                    : undefined;

                  return (
                    <div
                      key={item.id}
                      className='flex gap-4 py-4 items-center justify-between group'
                    >
                      <div className='flex gap-4 items-center flex-1 min-w-0'>
                        <div className='relative w-16 h-16 shrink-0 bg-gray-100 rounded-lg overflow-hidden'>
                          <Image
                            fill
                            sizes='64px'
                            src={
                              item.thumbnailUrl || item.coverImage
                                ? encodeURI(item.thumbnailUrl || item.coverImage)
                                : "/placeholder-book.png"
                            }
                            alt={item.title}
                            className='object-cover'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <div className='flex gap-1.5 items-center mb-1 flex-wrap'>
                            <span className='inline-block text-xs bg-orange-50 text-orange px-2 py-0.5 rounded-full font-medium uppercase tracking-wider'>
                              Book
                            </span>

                            {isPhysical ? (
                              <>
                                <span className='inline-block text-xs bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full font-medium uppercase tracking-wider border border-purple-100'>
                                  Physical Book
                                </span>
                                {showFreeEBook && (
                                  <span className='inline-block text-xs bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full font-medium uppercase tracking-wider border border-emerald-100'>
                                    E-Book (Free)
                                  </span>
                                )}
                                {stockIssue && (
                                  <span className='inline-block text-xs bg-red-50 text-red-600 px-2 py-0.5 rounded-full font-medium uppercase tracking-wider border border-red-200'>
                                    {stockIssue.available <= 0
                                      ? "Out of stock"
                                      : `Only ${stockIssue.available} left`}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className='inline-block text-xs bg-teal-50 text-teal-600 px-2 py-0.5 rounded-full font-medium uppercase tracking-wider border border-teal-100'>
                                E-Book
                              </span>
                            )}
                          </div>
                          <h3 className='text-sm font-medium text-navy line-clamp-1'>
                            {item.title}
                          </h3>
                          <p className='text-xs text-muted mt-0.5'>
                            {item.category || "Reading"}
                          </p>
                        </div>
                      </div>

                      <div className='text-center px-4 w-16 shrink-0'>
                        <span className='text-xs text-muted block uppercase font-medium'>
                          Qty
                        </span>
                        <span className='text-sm font-bold text-navy'>{primaryQuantity}</span>
                      </div>

                      <div className='text-right shrink-0 w-28'>
                        {isPhysical ? (
                          <>
                            <p className='text-sm font-semibold text-orange'>
                              ৳
                              {Number(
                                quote?.items.find(
                                  line => line.bookId === item.id && line.format === "PHYSICAL",
                                )?.price ??
                                  Number(
                                    item.physicalSalePrice ??
                                      item.physicalRegularPrice ??
                                      item.discountPrice ??
                                      item.originalPrice ??
                                      0,
                                  ) * primaryQuantity,
                              ).toFixed(2)}
                            </p>

                            {/* RENDER ORIGINAL PRICE WITH STRIKETHROUGH FOR PHYSICAL BOOKS */}
                            {item.physicalSalePrice && item.physicalRegularPrice && (
                              <p className='text-xs text-muted line-through'>
                                ৳{item.physicalRegularPrice}
                              </p>
                            )}

                            {showFreeEBook && (
                              <p className='text-xs text-emerald-600 font-medium'>
                                Digital: ৳0 (Free)
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            <p className='text-sm font-semibold text-orange'>
                              ৳
                              {Number(
                                quote?.items.find(
                                  line => line.bookId === item.id && line.format === "DIGITAL",
                                )?.price ??
                                  Number(
                                    item.digitalSalePrice ??
                                      item.digitalRegularPrice ??
                                      item.discountPrice ??
                                      item.originalPrice ??
                                      0,
                                  ) * primaryQuantity,
                              ).toFixed(2)}
                            </p>
                            {item.digitalSalePrice && item.digitalRegularPrice && (
                              <p className='text-xs text-muted line-through'>
                                ৳{item.digitalRegularPrice}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Empty State Fallback */}
                {!orderSummary?.items.courses?.length &&
                  !orderSummary?.items.books?.length &&
                  !orderSummary.items.products.length && (
                    <p className='text-sm text-gray-500 text-center py-6'>
                      No items found in your checkout selection.
                    </p>
                  )}
              </div>
            </div>

            {/* Out-of-stock summary banner */}
            {hasPhysicalBook && stockIssues.length > 0 && (
              <div className='bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700 animate-fade-in'>
                <p className='font-semibold mb-1'>Some physical books are no longer available:</p>
                <ul className='list-disc list-inside space-y-0.5'>
                  {stockIssues.map(issue => (
                    <li key={issue.bookId}>
                      {issue.title} — requested {issue.requested}, only {issue.available} in stock
                    </li>
                  ))}
                </ul>
                <p className='mt-2 text-xs text-red-500'>
                  Please update the quantity or remove this item from your cart to continue.
                </p>
              </div>
            )}
            {stockCheckError && (
              <div className='bg-red-50 border border-red-200 rounded p-3 text-xs text-red-600'>
                {stockCheckError}
              </div>
            )}

            {/* DYNAMIC SHIPPING FORM */}
            {hasPhysicalBook && (
              <div
                className='bg-white rounded-lg shadow-md p-6 sm:p-8 border border-orange-100 animate-fade-in'
                style={{ animationDelay: "100ms" }}
              >
                <div className='flex items-center gap-2 mb-4 text-navy'>
                  <Truck className='w-5 h-5 text-orange' />
                  <h2 className='text-lg font-bold'>Delivery Address</h2>
                </div>
                <p className='text-xs text-muted mb-4 -mt-2'>
                  You have physical items in your order. Select your division, district and upazila
                  — we&apos;ll work out the delivery zone and cost automatically.
                </p>

                {deliveryArea && (
                  <div className='mb-4 flex items-center gap-2 p-3 bg-blue-50 border border-blue-100 text-navy rounded-md text-xs font-medium'>
                    <MapPin className='w-4 h-4 text-orange shrink-0' />
                    Detected:{" "}
                    {deliveryArea === "INSIDE_DHAKA"
                      ? "Inside Dhaka"
                      : deliveryArea === "DHAKA_SUBURBAN"
                        ? "Dhaka suburban"
                        : "Outside Dhaka"}{" "}
                    —{" "}
                    {isLoadingShippingQuote
                      ? "calculating delivery charge…"
                      : `delivery charge ৳${shippingCost.toFixed(2)}`}
                  </div>
                )}

                <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
                  <div>
                    <label className="block text-sm font-semibold text-navy mb-1">
                      Division *
                    </label>
                    <select
                      name='divisionId'
                      required
                      value={shippingDetails.divisionId}
                      onChange={handleInputChange}
                      className='w-full px-3 py-2 text-sm border border-gray-200 rounded-md bg-white focus:outline-hidden focus:border-orange transition-colors'
                    >
                      <option value=''>Select division</option>
                      {divisions.map(division => (
                        <option key={division.id} value={division.id}>
                          {division.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-navy mb-1">
                      District *
                    </label>
                    <select
                      name='districtId'
                      required
                      disabled={!shippingDetails.divisionId}
                      value={shippingDetails.districtId}
                      onChange={handleInputChange}
                      className='w-full px-3 py-2 text-sm border border-gray-200 rounded-md bg-white focus:outline-hidden focus:border-orange transition-colors disabled:bg-gray-50 disabled:text-muted'
                    >
                      <option value=''>Select district</option>
                      {filteredDistricts.map(district => (
                        <option key={district.id} value={district.id}>
                          {district.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className='sm:col-span-2'>
                    <label className="block text-sm font-semibold text-navy mb-1">
                      Upazila *
                    </label>
                    <select
                      name='upazilaId'
                      required
                      disabled={!shippingDetails.districtId}
                      value={shippingDetails.upazilaId}
                      onChange={handleInputChange}
                      className='w-full px-3 py-2 text-sm border border-gray-200 rounded-md bg-white focus:outline-hidden focus:border-orange transition-colors disabled:bg-gray-50 disabled:text-muted'
                    >
                      <option value=''>Select upazila</option>
                      {filteredUpazilas.map(upazila => (
                        <option key={upazila.id} value={upazila.id}>
                          {upazila.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className='sm:col-span-2'>
                    <label className="block text-sm font-semibold text-navy mb-1">
                      Full Name *
                    </label>
                    <input
                      type='text'
                      name='fullName'
                      required
                      value={shippingDetails.fullName}
                      onChange={handleInputChange}
                      placeholder='John Doe'
                      className='w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-hidden focus:border-orange transition-colors'
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-navy mb-1">
                      Phone Number *
                    </label>
                    <input
                      type='tel'
                      name='phoneNumber'
                      required
                      value={shippingDetails.phoneNumber}
                      onChange={handleInputChange}
                      placeholder='+880 1234...'
                      className='w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-hidden focus:border-orange transition-colors'
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-navy mb-1">
                      Postal Code *
                    </label>
                    <input
                      type='text'
                      name='postalCode'
                      required
                      value={shippingDetails.postalCode}
                      onChange={handleInputChange}
                      placeholder='1230'
                      className='w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-hidden focus:border-orange transition-colors'
                    />
                  </div>
                  <div className='sm:col-span-2'>
                    <label className="block text-sm font-semibold text-navy mb-1">
                      Street Address *
                    </label>
                    <input
                      type='text'
                      name='addressLine'
                      required
                      value={shippingDetails.addressLine}
                      onChange={handleInputChange}
                      placeholder='House 12, Road 4, Sector 3'
                      className='w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-hidden focus:border-orange transition-colors'
                    />
                  </div>
                </div>
              </div>
            )}

            {hasPhysicalBook && couriers && (
              <div className='bg-white rounded-lg shadow-md p-6 sm:p-8'>
                <h2 className='text-lg font-bold text-navy mb-4'>Delivery courier</h2>
                {couriers.length === 0 ? (
                  <p className='text-sm text-gray-600'>
                    Our couriers are busy right now. You can still order, and we will send your parcel as soon as
                    one is available.
                  </p>
                ) : couriers.length === 1 ? (
                  <p className='text-sm text-gray-600'>Your parcel will be delivered by {couriers[0]?.label}.</p>
                ) : (
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-3' role='radiogroup' aria-label='Delivery courier'>
                    {couriers.map(option => (
                      <button
                        key={option.courier}
                        type='button'
                        role='radio'
                        aria-checked={selectedCourier === option.courier}
                        onClick={() => setSelectedCourier(option.courier)}
                        className={`rounded-lg border p-3 text-sm font-semibold transition ${
                          selectedCourier === option.courier
                            ? "border-[#DA7C36] bg-orange-50 text-gray-900"
                            : "border-gray-200 text-gray-700 hover:border-gray-300"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Payment Options Wrapper */}
            <div
              className='bg-white rounded-lg shadow-md p-6 sm:p-8 animate-fade-in'
              style={{ animationDelay: "150ms" }}
            >
              <h2 className='text-lg font-bold text-navy mb-6'>Payment Option</h2>
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4'>
                {quoteLoading ? (
                  <p role='status' className='text-sm text-gray-600'>
                    Checking your order total…
                  </p>
                ) : noPaymentRequired ? (
                  <p
                    role='status'
                    className='rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800'
                  >
                    No payment required. Confirm your order to access your courses and digital
                    products.
                  </p>
                ) : (
                  paymentMethods.map(method => (
                    <button
                      key={method.id}
                      type='button'
                      disabled={method.disabled}
                      onClick={() => setPaymentMethod(method.id)}
                      className={`p-4 rounded-lg border transition-all duration-300 flex items-center gap-3 text-left cursor-pointer hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${
                        paymentMethod === method.id
                          ? "border-[#DA7C36] bg-orange-50 shadow-md"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm'>
                        <method.icon
                          className={`h-5 w-5 ${
                            paymentMethod === method.id ? "text-[#DA7C36]" : "text-gray-500"
                          }`}
                        />
                      </div>
                      <span>
                        <span className='block text-sm font-semibold text-gray-800'>
                          {method.label}
                        </span>
                        <span className='block text-xs text-gray-500'>{method.description}</span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Section - Order Summary Breakdown */}
          <div className='lg:col-span-1'>
            <div
              className='bg-white rounded-lg shadow-lg p-6 sticky top-36 animate-fade-in'
              style={{ animationDelay: "300ms" }}
            >
              <h2 className='text-xl font-bold text-navy mb-6'>Order Summary</h2>

              <form
                className='mb-4 flex gap-2'
                onSubmit={e => {
                  e.preventDefault();
                  const next = couponInput.trim().toUpperCase();
                  setCouponCode(next);
                  if (next) couponStorage.set(next);
                  else couponStorage.clear();
                }}
              >
                <input
                  type='text'
                  value={couponInput}
                  onChange={e => setCouponInput(e.target.value)}
                  placeholder='Coupon code'
                  maxLength={40}
                  aria-label='Coupon code'
                  className='min-w-0 flex-1 rounded border border-gray-200 px-3 py-1.5 text-sm uppercase focus:outline-none focus:ring-1 focus:ring-orange'
                />
                {couponCode && couponInput.trim().toUpperCase() === couponCode ? (
                  <button
                    type='button'
                    onClick={() => {
                      setCouponCode("");
                      setCouponInput("");
                      couponStorage.clear();
                    }}
                    className='rounded border border-gray-300 px-3 py-1.5 text-sm font-medium text-navy hover:bg-gray-50'
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type='submit'
                    disabled={!couponInput.trim() && !couponCode}
                    className='rounded bg-orange-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50'
                  >
                    Apply
                  </button>
                )}
              </form>

              <div className='space-y-3 border-t border-gray-200 pt-4'>
                <div className='flex justify-between text-navy'>
                  <span>Sub-total</span>
                  <span className='font-semibold'>
                    ৳{Number(quote?.subtotal ?? orderSummary.subtotal ?? 0).toFixed(2)}
                  </span>
                </div>
                {quote?.bundles?.map(bundle =>
                  bundle.savings > 0 ? (
                    <p key={bundle.id} className='text-sm text-emerald-700'>
                      Bundle price for {bundle.title} applied. You save ৳{bundle.savings.toFixed(2)}.
                    </p>
                  ) : null,
                )}
                {Number(quote?.discount ?? 0) > 0 && (
                  <div className='flex justify-between text-emerald-700'>
                    <span>Coupon {quote?.coupon?.code}</span>
                    <span className='font-semibold'>−৳{Number(quote?.discount).toFixed(2)}</span>
                  </div>
                )}
                <div className='flex justify-between text-navy'>
                  <span>Shipping</span>
                  <span className='font-semibold'>
                    {isLoadingShippingQuote
                      ? "Calculating…"
                      : hasPhysicalBook && !deliveryArea
                        ? "Select location"
                        : `৳${shippingCost.toFixed(2)}`}
                  </span>
                </div>
                {hasPhysicalBook && totalPhysicalWeight > 0 && (
                  <div className='flex justify-between text-xs text-muted'>
                    <span>Physical weight</span>
                    <span>{totalPhysicalWeight.toFixed(2)} kg</span>
                  </div>
                )}
                {extraWeightCharge > 0 && (
                  <div className='flex justify-between text-xs text-muted'>
                    <span>Extra weight charge</span>
                    <span>৳{extraWeightCharge.toFixed(2)}</span>
                  </div>
                )}
                <div className='flex justify-between text-lg font-bold text-navy pt-3 border-t border-gray-200'>
                  <span>Total</span>
                  <span className='text-orange'>৳{grandTotal.toFixed(2)} BDT</span>
                </div>
              </div>

              {(quoteError || checkoutError) && (
                <div
                  role='alert'
                  className='mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800'
                >
                  <p>{quoteError || checkoutError}</p>
                  {quoteError && couponCode && /coupon/i.test(quoteError) && (
                    <button
                      type='button'
                      className='mt-2 mr-3 font-semibold underline'
                      onClick={() => {
                        setCouponCode("");
                        setCouponInput("");
                        couponStorage.clear();
                      }}
                    >
                      Remove coupon
                    </button>
                  )}
                  <button
                    type='button'
                    className='mt-2 font-semibold underline'
                    onClick={() => {
                      setCheckoutError("");
                      setQuoteRevision(value => value + 1);
                    }}
                  >
                    Refresh checkout total
                  </button>
                </div>
              )}
              {!user && (
                <Link
                  href='/login'
                  className='mt-4 block text-sm font-semibold text-orange-700 underline'
                >
                  Sign in to confirm your order
                </Link>
              )}
              {needsContactPhone && (
                <div className='mt-4'>
                  <label
                    htmlFor='contactPhone'
                    className='block text-sm font-semibold text-navy mb-1.5'
                  >
                    Mobile number *
                  </label>
                  <input
                    id='contactPhone'
                    type='tel'
                    inputMode='tel'
                    autoComplete='tel'
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    placeholder='01XXXXXXXXX'
                    className='w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500'
                  />
                  <p className='mt-1 text-xs text-gray-500'>
                    Needed by the payment gateway. We&apos;ll save it to your profile.
                  </p>
                </div>
              )}
              <button
                disabled={!canCheckout || isSubmitting}
                onClick={handleCheckout}
                className='w-full mt-6 py-3 bg-linear-to-r from-orange to-orange-dark text-white rounded-lg font-bold text-base hover:shadow-lg hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100'
              >
                {isSubmitting ? (
                  <span className='animate-pulse'>PROCESSING...</span>
                ) : quoteLoading ? (
                  <span className='animate-pulse'>CHECKING TOTAL...</span>
                ) : isCheckingStock ? (
                  <span className='animate-pulse'>CHECKING STOCK...</span>
                ) : stockIssues.length > 0 ? (
                  "ITEM OUT OF STOCK"
                ) : !isFormValid ? (
                  "FILL SHIPPING DETAILS"
                ) : noPaymentRequired ? (
                  "CONFIRM ORDER"
                ) : paymentMethod === "CASH_ON_DELIVERY" ? (
                  "PLACE COD ORDER"
                ) : (
                  "PROCEED TO PAYMENT"
                )}
                {!isSubmitting && !isCheckingStock && <ArrowRight className='w-5 h-5' />}
              </button>

              {!canCheckout && !isCheckingStock && (
                <p className='text-xs text-red-500 text-center mt-2 font-medium'>
                  {stockIssues.length > 0
                    ? "Please resolve the out-of-stock item(s) above to continue."
                    : quoteError
                      ? "Refresh the checkout total to continue."
                      : quoteLoading
                        ? "Verifying the current prices…"
                        : hasPhysicalBook && !isFormValid
                          ? "Delivery address details are required to buy physical items."
                          : needsContactPhone && !contactPhoneValid
                            ? "Enter a valid mobile number (01XXXXXXXXX) to continue."
                            : "Add available products and sign in to continue."}
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      <style jsx>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes slide-down {
          from {
            opacity: 0;
            transform: translateY(-20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.6s ease-out both;
        }
        .animate-slide-down {
          animation: slide-down 0.5s ease-out;
        }
      `}</style>
    </div>
  );
}
